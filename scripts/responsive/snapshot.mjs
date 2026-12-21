import { spawn } from 'node:child_process';
import {
  createHash,
} from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  APP_PAGES,
  PUBLIC_PAGES,
  ORIGIN,
  corsHeaders,
  getUnmatched,
  resolveRoute,
} from './fixtures.mjs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const LAPTOP_WIDTHS = ['1280x720', '1366x768', '1440x900', '1536x864', '1600x900', '1920x1080'];
const MOBILE_WIDTHS = ['390x844', '768x1024'];

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    if (key === 'help' || key === 'mobile' || key === 'all') {
      out[key] = true;
      continue;
    }
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) {
      out[key] = true;
      continue;
    }
    out[key] = val;
    i += 1;
  }
  return out;
}

const HELP = `responsive snapshot harness

Usage:
  node scripts/responsive/snapshot.mjs --out <dir> [options]

Options:
  --base <url>       Dev server URL (default http://localhost:5173)
  --out <dir>        Output directory for PNG + manifest.json (required)
  --set <name>       laptop | mobile | all (default laptop)
  --widths <list>    Comma list of WxH (overrides --set widths)
  --pages <list>     Comma list of page slugs (default all)
  --port <n>         Edge CDP port (default 9350)
  --help             Show this help

Laptop set (frozen):  ${LAPTOP_WIDTHS.join(', ')}
Mobile set (changes allowed): ${MOBILE_WIDTHS.join(', ')}
Pages: ${[...PUBLIC_PAGES, ...APP_PAGES].map((p) => p.slug).join(', ')}
`;

function parseWidths(list, set) {
  let pairs;
  if (list) pairs = String(list).split(',').map((s) => s.trim()).filter(Boolean);
  else if (set === 'mobile') pairs = MOBILE_WIDTHS;
  else if (set === 'all') pairs = [...LAPTOP_WIDTHS, ...MOBILE_WIDTHS];
  else pairs = LAPTOP_WIDTHS;

  return pairs.map((p) => {
    const m = /^(\d+)x(\d+)$/.exec(p);
    if (!m) throw new Error(`bad width "${p}" (expected WxH)`);
    const width = Number(m[1]);
    const height = Number(m[2]);
    return { width, height, mobile: width <= 431 };
  });
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.waiters = new Map();
    ws.onmessage = (event) => {
      let m;
      try {
        m = JSON.parse(event.data);
      } catch {
        return;
      }
      if (m.id) {
        const p = this.pending.get(m.id);
        if (!p) return;
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error.message));
        else p.resolve(m.result);
        return;
      }
      if (!m.method) return;
      const waiters = this.waiters.get(m.method);
      if (waiters && waiters.length) {
        const w = waiters.shift();
        w.resolve(m.params);
      }
      const hs = this.handlers.get(m.method);
      if (hs) {
        for (const h of hs) {
          try {
            h(m.params);
          } catch (err) {
            console.error('handler error', err.message);
          }
        }
      }
    };
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    const list = this.handlers.get(method) ?? [];
    list.push(handler);
    this.handlers.set(method, list);
  }

  once(method, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const arr = this.waiters.get(method) ?? [];
      let timer;
      const entry = {
        resolve: (params) => {
          clearTimeout(timer);
          resolve(params);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      };
      timer = setTimeout(() => {
        const list = this.waiters.get(method) ?? [];
        const idx = list.indexOf(entry);
        if (idx >= 0) list.splice(idx, 1);
        reject(new Error(`timeout waiting for ${method}`));
      }, timeout);
      arr.push(entry);
      this.waiters.set(method, arr);
    });
  }

  async evaluate(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails) {
      const text =
        r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'evaluation failed';
      throw new Error(text.slice(0, 400));
    }
    return r.result?.value;
  }

  async waitFor(expression, timeout = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try {
        if (await this.evaluate(expression)) return true;
      } catch {
        // page navigating; retry
      }
      await delay(120);
    }
    throw new Error(`timeout waiting for ${expression}`);
  }
}

async function connect(port) {
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
      const target = list.find((t) => t.type === 'page');
      if (target?.webSocketDebuggerUrl) {
        const ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((res, rej) => {
          ws.onopen = res;
          ws.onerror = rej;
        });
        return new Cdp(ws);
      }
    } catch {
      // not up yet
    }
    await delay(200);
  }
  throw new Error('could not connect to Edge CDP');
}

const STABILITY_EXPR = `(() => {
  const t = document.body ? document.body.innerText : '';
  let h = 0;
  for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) | 0;
  const imgs = Array.from(document.images).filter((i) => i.complete).length;
  return [
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
    document.images.length,
    imgs,
    t.length,
    h,
  ].join('|');
})()`;

async function waitStable(cdp, { interval = 300, tries = 16 } = {}) {
  let prev = null;
  for (let i = 0; i < tries; i += 1) {
    const sig = await cdp.evaluate(STABILITY_EXPR).catch(() => null);
    if (sig && sig === prev) return true;
    prev = sig;
    await delay(interval);
  }
  return false;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  if (!args.out || typeof args.out !== 'string') {
    process.stderr.write('missing --out <dir>\n\n' + HELP);
    process.exitCode = 2;
    return;
  }

  const base = (typeof args.base === 'string' ? args.base : 'http://localhost:5173').replace(/\/+$/, '');
  const outDir = path.resolve(args.out);
  const port = Number(typeof args.port === 'string' ? args.port : 9350);
  const set = typeof args.set === 'string' ? args.set : args.all ? 'all' : args.mobile ? 'mobile' : 'laptop';
  const viewports = parseWidths(typeof args.widths === 'string' ? args.widths : null, set);
  const pageFilter = typeof args.pages === 'string'
    ? new Set(args.pages.split(',').map((s) => s.trim()).filter(Boolean))
    : null;

  const publicPages = PUBLIC_PAGES.filter((p) => !pageFilter || pageFilter.has(p.slug));
  const appPages = APP_PAGES.filter((p) => !pageFilter || pageFilter.has(p.slug));

  const probe = await fetch(base + '/').then((r) => r.status).catch(() => 0);
  if (!probe) {
    throw new Error(`dev server not reachable at ${base} (start it first)`);
  }

  mkdirSync(outDir, { recursive: true });
  const profile = path.join(os.tmpdir(), `responsive-edge-profile-${port}-${process.pid}`);
  rmSync(profile, { recursive: true, force: true });

  const edge = spawn(
    EDGE,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--enable-unsafe-swiftshader',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--force-color-profile=srgb',
      '--disable-threaded-animation',
      '--disable-threaded-scrolling',
      '--disable-checker-imaging',
      '--run-all-compositor-stages-before-draw',
      '--window-size=1920,1080',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp;
  try {
    cdp = await connect(port);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const css = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition-duration: 0s !important; transition-delay: 0s !important; scroll-behavior: auto !important; } canvas { display: none !important; }';
        const inject = () => {
          const style = document.createElement('style');
          style.textContent = css;
          (document.head || document.documentElement).appendChild(style);
        };
        if (document.head) inject();
        else document.addEventListener('DOMContentLoaded', inject, { once: true });
      })();`,
    });

    await cdp.send('Fetch.enable', {
      patterns: [
        { urlPattern: '*localhost:5002/*', requestStage: 'Request' },
        { urlPattern: '*api.github.com/*', requestStage: 'Request' },
      ],
    });

    cdp.on('Fetch.requestPaused', async (params) => {
      const { requestId, request } = params;
      try {
        const origin = request.headers?.Origin || request.headers?.origin || ORIGIN;
        if (request.method === 'OPTIONS') {
          await cdp.send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 204,
            responseHeaders: corsHeaders(origin),
            body: '',
          });
          return;
        }
        const route = resolveRoute(request.method, request.url);
        const headers = [
          ...corsHeaders(origin),
          { name: 'Content-Type', value: 'application/json; charset=utf-8' },
          { name: 'Cache-Control', value: 'no-store' },
        ];
        await cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: route.status,
          responseHeaders: headers,
          body: Buffer.from(JSON.stringify(route.body)).toString('base64'),
        });
      } catch (err) {
        console.error('fetch handler failed', err.message);
      }
    });

    const setViewport = async (vp) => {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: Boolean(vp.mobile),
        screenWidth: vp.width,
        screenHeight: vp.height,
      });
    };

    const setTheme = async (theme) => {
      await cdp
        .evaluate(`localStorage.setItem('repoready-theme', ${JSON.stringify(theme)})`)
        .catch(() => undefined);
    };

    const navigateAndReady = async (url, { settle = 900, stable = true } = {}) => {
      const loaded = cdp.once('Page.loadEventFired', 25000);
      await cdp.send('Page.navigate', { url });
      await loaded.catch(() => undefined);
      await cdp.waitFor('document.readyState === "complete"', 15000).catch(() => undefined);
      await cdp.evaluate('document.fonts.ready.then(() => true)', true).catch(() => undefined);
      const start = Date.now();
      while (Date.now() - start < 12000) {
        const busy = await cdp
          .evaluate(`(() => {
            if (document.querySelector('.animate-spin, .animate-pulse, .bg-shimmer')) return true;
            for (const w of document.querySelectorAll('.blur-text span')) {
              const cs = getComputedStyle(w);
              const m = cs.filter.match(/blur\\(([0-9.]+)px\\)/);
              const blur = m ? parseFloat(m[1]) : 0;
              if (parseFloat(cs.opacity) < 0.999 || blur > 0.05 || cs.transform !== 'none') return true;
            }
            return false;
          })()`)
          .catch(() => false);
        if (!busy) break;
        await delay(180);
      }
      if (stable) await waitStable(cdp);
      await delay(settle);
    };

    const capture = async () => {
      await cdp
        .evaluate(`(() => {
          const strips = document.querySelectorAll('span[style*="tabular-nums"] [style*="translateY"]');
          strips.forEach((el) => {
            const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
            el.style.transform = 'translate3d(' + Math.round(m.m41) + 'px,' + Math.round(m.m42) + 'px,0)';
          });
          return strips.length;
        })()`)
        .catch(() => 0);
      await cdp
        .evaluate(
          'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))',
          true
        )
        .catch(() => undefined);
      const metrics = await cdp.send('Page.getLayoutMetrics');
      const cs = metrics.cssContentSize ?? metrics.contentSize;
      const width = Math.max(1, Math.ceil(cs.width));
      const height = Math.max(1, Math.ceil(cs.height));
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height, scale: 1 },
      });
      return { buf: Buffer.from(shot.data, 'base64'), width, height };
    };

    const cases = [];
    for (const vp of viewports) {
      for (const p of publicPages) {
        for (const theme of ['dark', 'light']) {
          cases.push({ page: p, vp, theme });
        }
      }
      for (const p of appPages) {
        cases.push({ page: p, vp, theme: 'dark' });
      }
    }

    await setViewport({ width: 1280, height: 800, mobile: false });
    await navigateAndReady(base + '/', { settle: 400, stable: false });

    const manifest = {
      generatedAt: new Date().toISOString(),
      base,
      set,
      viewports: viewports.map((v) => `${v.width}x${v.height}`),
      captures: [],
    };

    for (const c of cases) {
      await setViewport(c.vp);
      await setTheme(c.theme);
      await navigateAndReady(base + c.page.url);
      const { buf, width, height } = await capture();
      const name = `${c.page.slug}__${c.vp.width}x${c.vp.height}__${c.theme}`;
      const file = `${name}.png`;
      writeFileSync(path.join(outDir, file), buf);
      const sha256 = createHash('sha256').update(buf).digest('hex');
      manifest.captures.push({
        name,
        file,
        url: c.page.url,
        theme: c.theme,
        vp: { width: c.vp.width, height: c.vp.height, mobile: Boolean(c.vp.mobile) },
        cssWidth: width,
        cssHeight: height,
        bytes: buf.length,
        sha256,
      });
      console.log(`[shot] ${name} css=${width}x${height} bytes=${buf.length} sha=${sha256.slice(0, 12)}`);
    }

    writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`[manifest] ${path.join(outDir, 'manifest.json')} (${manifest.captures.length} captures)`);
    const unresolved = getUnmatched();
    console.log(`[unmatched routes] ${unresolved.join(' | ') || 'none'}`);
  } finally {
    if (cdp) await cdp.send('Browser.close').catch(() => undefined);
    await delay(400);
    try {
      edge.kill();
    } catch {
      // already gone
    }
    await delay(200);
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('SNAPSHOT FAILED', err.message);
  process.exitCode = 1;
});
