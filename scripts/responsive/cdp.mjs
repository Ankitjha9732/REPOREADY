// Shared headless-Chrome (Edge) CDP helpers for the responsive harness.
// Fixtures are intercepted inside the script via Fetch domain; nothing in the
// app ever imports them.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { corsHeaders, resolveRoute } from './fixtures.mjs';

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

import { existsSync } from 'node:fs';

export const BROWSER = EDGE_CANDIDATES.find((p) => existsSync(p));

export const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export class Cdp {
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
      const arr = this.waiters.get(m.method);
      if (arr && arr.length) arr.shift().resolve(m.params);
      const hs = this.handlers.get(m.method);
      if (hs) {
        for (const h of hs) {
          try {
            h(m.params);
          } catch (err) {
            // handler errors must never kill a capture run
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

  once(method, timeout = 25000) {
    return new Promise((resolve, reject) => {
      const arr = this.waiters.get(method) ?? [];
      const entry = { resolve };
      arr.push(entry);
      this.waiters.set(method, arr);
      setTimeout(() => {
        const list = this.waiters.get(method) ?? [];
        const i = list.indexOf(entry);
        if (i >= 0) list.splice(i, 1);
        reject(new Error(`timeout waiting for ${method}`));
      }, timeout);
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
        r.exceptionDetails.exception?.description ||
        r.exceptionDetails.text ||
        'evaluation failed';
      throw new Error(text.slice(0, 400));
    }
    return r.result?.value;
  }

  async waitFor(expression, timeout = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try {
        if (await this.evaluate(expression)) return true;
      } catch {
        // navigation in flight
      }
      await delay(120);
    }
    throw new Error(`timeout waiting for ${expression}`);
  }
}

export async function connect(port) {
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
  throw new Error(`could not connect to CDP port ${port}`);
}

export async function launch(port, { hideScrollbars = true, reducedMotion = true } = {}) {
  if (!BROWSER) throw new Error('no Edge/Chrome executable found');
  const profile = path.join(os.tmpdir(), `responsive-cdp-${port}-${process.pid}`);
  rmSync(profile, { recursive: true, force: true });
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--enable-unsafe-swiftshader',
    '--force-device-scale-factor=1',
    '--force-color-profile=srgb',
    '--disable-threaded-animation',
    '--disable-threaded-scrolling',
    '--disable-checker-imaging',
    '--run-all-compositor-stages-before-draw',
    '--window-size=1920,1080',
  ];
  if (hideScrollbars) args.push('--hide-scrollbars');
  args.push('about:blank');
  const proc = spawn(BROWSER, args, { stdio: 'ignore' });
  const cdp = await connect(port);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  if (reducedMotion) {
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
  }
  // Kill CSS animations/transitions and hide WebGL canvases before first paint.
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const css = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition-duration: 0s !important; transition-delay: 0s !important; scroll-behavior: auto !important; caret-color: transparent !important; } canvas { display: none !important; }';
      const inject = () => {
        const style = document.createElement('style');
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
      };
      if (document.head) inject();
      else document.addEventListener('DOMContentLoaded', inject, { once: true });
    })();`,
  });
  const consoleErrors = [];
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      consoleErrors.push(p.args?.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });
  cdp.on('Runtime.exceptionThrown', (p) => {
    consoleErrors.push(
      p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception'
    );
  });
  return { cdp, proc, profile, consoleErrors };
}

export async function closeBrowser(env) {
  const { cdp, proc, profile } = env;
  try {
    await cdp.send('Browser.close');
  } catch {
    // already gone
  }
  await delay(400);
  try {
    proc.kill();
  } catch {
    // already gone
  }
  await delay(200);
  rmSync(profile, { recursive: true, force: true });
}

export async function setViewport(cdp, width, height, { mobile = false } = {}) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
}

// Intercept every backend + GitHub API call and answer from fixtures.
export async function installFixtures(cdp) {
  await cdp.send('Fetch.enable', {
    patterns: [
      { urlPattern: '*localhost:5002/*', requestStage: 'Request' },
      { urlPattern: '*api.github.com/*', requestStage: 'Request' },
    ],
  });
  cdp.on('Fetch.requestPaused', async (params) => {
    const { requestId, request } = params;
    try {
      const origin = request.headers?.Origin || request.headers?.origin || 'http://localhost:5173';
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
    } catch {
      // never crash the capture loop
    }
  });
}

const STABILITY_EXPR = `(() => {
  const t = document.body ? document.body.innerText : '';
  let h = 0;
  for (let i = 0; i < t.length; i += 1) h = (h * 31 + t.charCodeAt(i)) | 0;
  return [document.documentElement.scrollWidth, document.documentElement.scrollHeight,
    document.images.length, t.length, h].join('|');
})()`;

async function waitStable(cdp, { interval = 250, tries = 16 } = {}) {
  let prev = null;
  for (let i = 0; i < tries; i += 1) {
    const sig = await cdp.evaluate(STABILITY_EXPR).catch(() => null);
    if (sig && sig === prev) return true;
    prev = sig;
    await delay(interval);
  }
  return false;
}

export async function navigateReady(cdp, url, { settle = 700, stable = true } = {}) {
  const loaded = cdp.once('Page.loadEventFired', 25000);
  await cdp.send('Page.navigate', { url });
  await loaded.catch(() => undefined);
  await cdp.waitFor('document.readyState === "complete"', 15000).catch(() => undefined);
  await cdp.evaluate('document.fonts.ready.then(() => true)', true).catch(() => undefined);
  // Wait for JS-driven loaders/spinners to settle.
  const start = Date.now();
  while (Date.now() - start < 10000) {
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
    await delay(150);
  }
  if (stable) await waitStable(cdp);
  await delay(settle);
}
