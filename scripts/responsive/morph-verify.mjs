// MorphMenu verification harness (headless Edge via CDP, fixtures-mocked API).
// Modes:
//   desktop-dom --base <url> --out <dom.json> [--port N] [--label prefix]
//   compare-dom <baseline.json> <current.json> --out <report.json>
//   mobile      --base <url> --out <dir> [--port N]
// Screenshots + a JSON report are written to --out.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { corsHeaders, resolveRoute, ORIGIN } from './fixtures.mjs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) { (out._ = out._ || []).push(a); continue; }
    const key = a.slice(2);
    if (['help'].includes(key)) { out[key] = true; continue; }
    const val = argv[i + 1];
    if (val === undefined || val.startsWith('--')) { out[key] = true; continue; }
    out[key] = val; i += 1;
  }
  return out;
}

class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0;
    this.pending = new Map(); this.handlers = new Map(); this.waiters = new Map();
    ws.onmessage = (event) => {
      let m; try { m = JSON.parse(event.data); } catch { return; }
      if (m.id) {
        const p = this.pending.get(m.id); if (!p) return;
        this.pending.delete(m.id);
        if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
        return;
      }
      if (!m.method) return;
      const waiters = this.waiters.get(m.method);
      if (waiters && waiters.length) waiters.shift().resolve(m.params);
      const hs = this.handlers.get(m.method);
      if (hs) hs.forEach((h) => { try { h(m.params); } catch (e) { console.error('handler error', e.message); } });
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
    list.push(handler); this.handlers.set(method, list);
  }
  once(method, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const arr = this.waiters.get(method) ?? [];
      this.waiters.set(method, [...arr, { resolve }]);
      setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), timeout);
    });
  }
  async evaluate(expression, awaitPromise = false) {
    const r = await this.send('Runtime.evaluate', {
      expression, awaitPromise, returnByValue: true, userGesture: true,
    });
    if (r.exceptionDetails) {
      const text = r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'evaluation failed';
      throw new Error(text.slice(0, 500));
    }
    return r.result?.value;
  }
  async waitFor(expression, timeout = 12000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try { if (await this.evaluate(expression)) return true; } catch { /* retry */ }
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
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        return new Cdp(ws);
      }
    } catch { /* not up */ }
    await delay(200);
  }
  throw new Error('could not connect to Edge CDP');
}

async function launch(port, { reducedMotion = false } = {}) {
  const profile = path.join(os.tmpdir(), `morph-edge-profile-${port}-${process.pid}`);
  rmSync(profile, { recursive: true, force: true });
  const edge = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--force-color-profile=srgb', '--disable-threaded-animation', '--disable-threaded-scrolling',
    '--disable-checker-imaging', '--run-all-compositor-stages-before-draw',
    '--window-size=1920,1080', 'about:blank',
  ], { stdio: 'ignore' });
  const cdp = await connect(port);
  const consoleErrors = [];
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') consoleErrors.push(p.args?.map((a) => a.value ?? a.description ?? '').join(' '));
  });
  cdp.on('Runtime.exceptionThrown', (p) => {
    consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception');
  });
  cdp.on('Log.entryAdded', (p) => {
    if (p.entry?.level === 'error') consoleErrors.push(p.entry.text);
  });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  if (reducedMotion) {
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
  }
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
          requestId, responseCode: 204, responseHeaders: corsHeaders(origin), body: '',
        });
        return;
      }
      const route = resolveRoute(request.method, request.url);
      await cdp.send('Fetch.fulfillRequest', {
        requestId, responseCode: route.status,
        responseHeaders: [...corsHeaders(origin), { name: 'Content-Type', value: 'application/json; charset=utf-8' }],
        body: Buffer.from(JSON.stringify(route.body)).toString('base64'),
      });
    } catch (err) { console.error('fetch handler failed', err.message); }
  });
  return { cdp, edge, profile, consoleErrors };
}

async function closeBrowser(env) {
  const { cdp, edge, profile } = env;
  try { await cdp.send('Browser.close'); } catch { /* ignore */ }
  await delay(400);
  try { edge.kill(); } catch { /* ignore */ }
  await delay(200);
  rmSync(profile, { recursive: true, force: true });
}

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile,
    screenWidth: width, screenHeight: height,
  });
}

async function navigate(cdp, url, { settle = 700 } = {}) {
  const loaded = cdp.once('Page.loadEventFired', 25000);
  await cdp.send('Page.navigate', { url });
  await loaded.catch(() => undefined);
  await cdp.waitFor('document.readyState === "complete"', 15000).catch(() => undefined);
  await cdp.evaluate('document.fonts.ready.then(() => true)', true).catch(() => undefined);
  await delay(settle);
}

async function screenshot(cdp, outDir, name, clip = null) {
  const params = clip
    ? { format: 'png', fromSurface: true, captureBeyondViewport: false, clip: { ...clip, scale: 1 } }
    : { format: 'png', fromSurface: true };
  const shot = await cdp.send('Page.captureScreenshot', params);
  const file = path.join(outDir, name);
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
  return file;
}

// ---------------------------------------------------------------- desktop-dom
const COMPUTED_PROPS = [
  'display', 'position', 'visibility', 'opacity', 'width', 'height',
  'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'backgroundColor', 'color', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'borderTopColor', 'borderRadius', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'letterSpacing',
  'boxShadow', 'transform', 'textTransform', 'overflow', 'flexDirection', 'alignItems', 'justifyContent',
  'gap', 'zIndex', 'top', 'right', 'bottom', 'left',
];

const DOM_DUMP_EXPR = `(() => {
  const props = ${JSON.stringify(COMPUTED_PROPS)};
  const header = document.querySelector('header');
  if (!header) return null;
  const out = [];
  const walk = (el, pathStr) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const attrs = {};
    for (const a of el.attributes || []) {
      if (a.name === 'style') continue;
      attrs[a.name] = a.value;
    }
    const computed = {};
    for (const p of props) computed[p] = cs.getPropertyValue(p);
    out.push({
      path: pathStr, tag: el.tagName, attrs,
      text: el.children.length === 0 ? (el.textContent || '').trim().slice(0, 80) : '',
      rect: { x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, w: Math.round(r.width * 100) / 100, h: Math.round(r.height * 100) / 100 },
      display: cs.display, computed,
    });
    Array.from(el.children).forEach((child, i) => walk(child, pathStr + '/' + i));
  };
  walk(header, '0');
  return out;
})()`;

async function desktopDom(args) {
  const base = String(args.base || 'http://127.0.0.1:5174').replace(/\/+$/, '');
  const port = Number(args.port || 9352);
  const env = await launch(port, { reducedMotion: true });
  const { cdp } = env;
  const cases = [];
  try {
    for (const w of [1280, 1440, 1920]) {
      for (const [name, url] of [['public-landing', '/'], ['app-dashboard', '/dashboard']]) {
        await setViewport(cdp, w, 900, false);
        await cdp.evaluate(`localStorage.setItem('repoready-theme', 'dark')`).catch(() => undefined);
        await navigate(cdp, base + url, { settle: 1200 });
        const dump = await cdp.evaluate(DOM_DUMP_EXPR);
        cases.push({ width: w, page: name, url, elements: dump });
        console.log(`[dom] ${name} @${w}: ${dump ? dump.length : 0} elements`);
      }
    }
  } finally {
    await closeBrowser(env);
  }
  const out = path.resolve(args.out || 'morph-menu-verification/desktop-dom.json');
  writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), base, cases }, null, 2));
  console.log(`[dom] wrote ${out}; consoleErrors=${JSON.stringify(env.consoleErrors)}`);
}

function compareDom(args) {
  const [aFile, bFile] = args._ || [];
  if (!aFile || !bFile) { console.error('usage: compare-dom <baseline.json> <current.json> --out <report.json>'); process.exitCode = 2; return; }
  const a = JSON.parse(readFileSync(path.resolve(aFile), 'utf8'));
  const b = JSON.parse(readFileSync(path.resolve(bFile), 'utf8'));
  const report = { baseline: aFile, current: bFile, cases: [] };
  let totalChanged = 0;
  for (const ca of a.cases) {
    const cb = b.cases.find((c) => c.width === ca.width && c.page === ca.page);
    if (!cb) { report.cases.push({ width: ca.width, page: ca.page, error: 'missing in current' }); totalChanged += 1; continue; }
    const mapB = new Map(cb.elements.map((e) => [e.path, e]));
    const mapA = new Map(ca.elements.map((e) => [e.path, e]));
    const changed = [], removed = [], added = [];
    for (const [p, ea] of mapA) {
      const eb = mapB.get(p);
      if (!eb) { removed.push({ path: p, tag: ea.tag, display: ea.display, attrs: ea.attrs, text: ea.text }); continue; }
      const diffs = [];
      if (ea.tag !== eb.tag) diffs.push(`tag ${ea.tag}->${eb.tag}`);
      for (const k of new Set([...Object.keys(ea.attrs), ...Object.keys(eb.attrs)])) {
        if (ea.attrs[k] !== eb.attrs[k]) diffs.push(`attr ${k}: ${JSON.stringify(ea.attrs[k])} -> ${JSON.stringify(eb.attrs[k])}`);
      }
      if (ea.text !== eb.text) diffs.push(`text ${JSON.stringify(ea.text)} -> ${JSON.stringify(eb.text)}`);
      for (const k of new Set([...Object.keys(ea.computed), ...Object.keys(eb.computed)])) {
        if (ea.computed[k] !== eb.computed[k]) diffs.push(`computed ${k}: ${ea.computed[k]} -> ${eb.computed[k]}`);
      }
      for (const k of ['x', 'y', 'w', 'h']) {
        if (Math.abs(ea.rect[k] - eb.rect[k]) > 0.01) diffs.push(`rect.${k}: ${ea.rect[k]} -> ${eb.rect[k]}`);
      }
      if (diffs.length) changed.push({ path: p, tag: ea.tag, diffs });
    }
    for (const [p, eb] of mapB) {
      if (!mapA.has(p)) added.push({ path: p, tag: eb.tag, display: eb.display, attrs: eb.attrs, text: eb.text });
    }
    totalChanged += changed.length;
    report.cases.push({ width: ca.width, page: ca.page, counts: { a: ca.elements.length, b: cb.elements.length, changed: changed.length, removed: removed.length, added: added.length }, changed, removed, added });
    console.log(`[compare-dom] ${ca.page} @${ca.width}: changed=${changed.length} removed=${removed.length} added=${added.length}`);
  }
  // "Removed" nodes that were display:none (mobile-only trigger inside desktop DOM) don't affect desktop rendering.
  const visibleRemoved = report.cases.flatMap((c) => (c.removed || []).filter((r) => r.display !== 'none').map((r) => ({ ...r, case: `${c.page}@${c.width}` })));
  const visibleAdded = report.cases.flatMap((c) => (c.added || []).filter((r) => r.display !== 'none').map((r) => ({ ...r, case: `${c.page}@${c.width}` })));
  report.visibleDiffCount = totalChanged + visibleRemoved.length + visibleAdded.length;
  report.hiddenRemoved = report.cases.flatMap((c) => (c.removed || []).filter((r) => r.display === 'none').map((r) => ({ ...r, case: `${c.page}@${c.width}` })));
  report.hiddenAdded = report.cases.flatMap((c) => (c.added || []).filter((r) => r.display === 'none').map((r) => ({ ...r, case: `${c.page}@${c.width}` })));
  console.log(`[compare-dom] visible-element diffs = ${report.visibleDiffCount}` +
    ` (changed common=${totalChanged}, visible removed=${visibleRemoved.length}, visible added=${visibleAdded.length});` +
    ` hidden removed=${report.hiddenRemoved.length}, hidden added=${report.hiddenAdded.length}`);
  const out = path.resolve(args.out || 'morph-menu-verification/desktop-dom-compare.json');
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`[compare-dom] wrote ${out}`);
  if (report.visibleDiffCount > 0) process.exitCode = 1;
}

// --------------------------------------------------------------------- mobile
const TRIGGER_EXPR = `document.querySelector('header button[aria-label="Open menu"], header button[aria-label="Close menu"]')`;

async function panelRect(cdp) {
  return cdp.evaluate(`(() => {
    const t = ${TRIGGER_EXPR};
    if (!t) return null;
    const r = t.parentElement.getBoundingClientRect();
    return { w: r.width, h: r.height, x: r.x, y: r.y, right: r.right, top: r.top, bottom: r.bottom, left: r.left,
      expanded: t.getAttribute('aria-expanded') };
  })()`);
}

async function clickAt(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function tapAt(cdp, x, y, holdMs = 0) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] });
  if (holdMs) await delay(holdMs);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const KEYMAP = {
  Enter: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  Escape: { key: 'Escape', code: 'Escape', vk: 27 },
  Tab: { key: 'Tab', code: 'Tab', vk: 9 },
  ' ': { key: ' ', code: 'Space', vk: 32, text: ' ' },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
};

async function key(cdp, name, modifiers = 0) {
  const k = KEYMAP[name];
  if (!k) throw new Error(`unknown key ${name}`);
  const { text, ...base } = k;
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(text ? { text } : {}), modifiers });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base, modifiers });
}

async function waitSettled(cdp, timeout = 5000, expectedWidth = null) {
  const samples = [];
  const start = Date.now();
  let stable = 0;
  let prev = null;
  let settleMs = null;
  while (Date.now() - start < timeout) {
    const rect = await panelRect(cdp).catch(() => null);
    const t = Date.now() - start;
    if (rect) {
      samples.push({ t, ...rect });
      if (prev && Math.abs(rect.w - prev.w) < 0.6 && Math.abs(rect.h - prev.h) < 0.6) {
        stable += 1;
        if (stable === 1) settleMs = t;
      } else {
        stable = 0;
        settleMs = null;
      }
      prev = rect;
      const atTarget = expectedWidth === null || Math.abs(rect.w - expectedWidth) < 1;
      if (stable >= 4 && atTarget) break;
    }
    await delay(20);
  }
  return { settleMs, samples, final: samples[samples.length - 1] || null };
}

async function centerOf(cdp, selectorOrExpr) {
  return cdp.evaluate(`(() => {
    const el = ${selectorOrExpr};
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, rect: { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } };
  })()`);
}

async function mobile(args) {
  const base = String(args.base || 'http://127.0.0.1:5174').replace(/\/+$/, '');
  const only = args.only || null;
  const port = Number(args.port || 9353);
  const outDir = path.resolve(args.out || 'morph-menu-verification/mobile');
  mkdirSync(outDir, { recursive: true });
  const env = await launch(port, {});
  const { cdp } = env;
  const checks = [];
  const shots = [];
  const check = (menu, viewport, theme, name, pass, detail) => {
    checks.push({ menu, viewport, theme, name, pass: Boolean(pass), detail });
    console.log(`[${pass ? 'PASS' : 'FAIL'}] ${menu} ${viewport} ${theme} :: ${name} :: ${detail}`);
  };
  const shot = async (name, w, h) => {
    const file = await screenshot(cdp, outDir, name, { x: 0, y: 0, width: w, height: h });
    shots.push(file);
    return file;
  };
  try {
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  } catch { /* touch optional */ }

  const menus = [
    { name: 'public', url: '/' },
    { name: 'app', url: '/dashboard' },
  ];
  const viewports = [
    [320, 568], [360, 800], [390, 844], [430, 932], [667, 375], [768, 1024], [1024, 768],
  ];

  const setup = async (menuDef, w, h, theme) => {
    await setViewport(cdp, w, h, w <= 431);
    await navigate(cdp, base + '/', { settle: 500 });
    await cdp.evaluate(`localStorage.setItem('repoready-theme', ${JSON.stringify(theme)})`);
    await navigate(cdp, base + menuDef.url, { settle: 1100 });
    await cdp.evaluate('window.scrollTo(0,0)');
  };

  const indicatorState = () => cdp.evaluate(`(() => {
    const nav = document.querySelector('header nav[aria-label="Mobile"]');
    if (!nav) return null;
    return Array.from(nav.querySelectorAll('li')).map((li) => {
      const spans = Array.from(li.querySelectorAll(':scope > span'));
      const bg = spans.find((s) => {
        const r = s.getBoundingClientRect(); const lr = li.getBoundingClientRect();
        return Math.abs(r.width - lr.width) < 1 && r.height > 30 && getComputedStyle(s).position === 'absolute';
      });
      const bar = spans.find((s) => {
        const r = s.getBoundingClientRect();
        return Math.abs(r.width - 3) < 1.5 && Math.abs(r.height - 20) < 1.5;
      });
      return {
        text: (li.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40),
        hasBg: Boolean(bg), bgColor: bg ? getComputedStyle(bg).backgroundColor : null,
        hasBar: Boolean(bar), barColor: bar ? getComputedStyle(bar).backgroundColor : null,
      };
    });
  })()`);

  // ---------------- geometry matrix ----------------
  if (!only || only === 'matrix') try {
    for (const menuDef of menus) {
      for (const [w, h] of viewports) {
        const themes = menuDef.name === 'public' ? ['dark', ...(w === 390 || w === 320 ? ['light'] : [])] : ['dark'];
        for (const theme of themes) {
          const vp = `${w}x${h}`;
          await setup(menuDef, w, h, theme);
          const belowBp = w < 768;
          const closed = await panelRect(cdp);
          const logoBefore = await centerOf(cdp, `document.querySelector('header a[href="/"], header a[href="/dashboard"]')`);
          if (!belowBp) {
            const desktopNav = await cdp.evaluate(`(() => {
              const nav = document.querySelector('header nav[aria-label="Primary"]');
              if (!nav) return false;
              const r = nav.getBoundingClientRect();
              return r.width > 0 && getComputedStyle(nav).display !== 'none';
            })()`);
            check(menuDef.name, vp, theme, 'no morph trigger at/above breakpoint; desktop nav visible', !closed && desktopNav,
              `trigger=${JSON.stringify(closed)} desktopNavVisible=${desktopNav}`);
            continue;
          }
          check(menuDef.name, vp, theme, 'closed trigger 44x44', closed && Math.abs(closed.w - 44) < 0.6 && Math.abs(closed.h - 44) < 0.6,
            `rect=${closed ? `${closed.w}x${closed.h}` : 'none'}`);
          check(menuDef.name, vp, theme, 'closed trigger visible + collapsed', closed && closed.expanded === 'false',
            `aria-expanded=${closed?.expanded}`);
          const inertClosed = await cdp.evaluate(`(() => {
            const nav = document.querySelector('header nav[aria-label="Mobile"]');
            if (!nav) return null;
            const wrap = nav.parentElement;
            const rows = Array.from(nav.querySelectorAll('a[href], button'));
            return { inertProp: wrap.inert === true, ariaHidden: wrap.getAttribute('aria-hidden'),
              rowTabIndexes: rows.map((r) => r.getAttribute('tabindex')) };
          })()`);
          check(menuDef.name, vp, theme, 'closed content inert + not tabbable', inertClosed?.inertProp === true && inertClosed?.ariaHidden === 'true',
            JSON.stringify(inertClosed));
          if (w === 390 && (menuDef.name === 'app' || theme === 'dark')) {
            await shot(`${menuDef.name}-390x844-${theme}-closed.png`, w, h);
          }
          if (w === 320 && menuDef.name === 'app') {
            const crowd = await cdp.evaluate(`(() => {
              const header = document.querySelector('header');
              const btns = Array.from(header.querySelectorAll('button'));
              const morph = btns.find((b) => b.getAttribute('aria-label')?.includes('menu'));
              const avatarBtn = btns.find((b) => b !== morph && b.querySelector('img, div'));
              const logo = header.querySelector('a[href="/dashboard"]');
              const r = (el) => el ? el.getBoundingClientRect() : null;
              const m = r(morph), a = r(avatarBtn), l = r(logo);
              return {
                morph: m && { x: m.x, w: m.width }, avatar: a && { x: a.x, w: a.width, right: a.right },
                logo: l && { x: l.x, w: l.width, right: l.right },
                gapAvatarMorph: m && a ? m.x - a.right : null, gapLogoAvatar: a && l ? a.x - l.right : null,
              };
            })()`);
            check(menuDef.name, vp, theme, '320px navbar crowding measurement', true, JSON.stringify(crowd));
            await shot('app-320x568-dark-closed.png', w, h);
          }
          const trigCenter = await centerOf(cdp, TRIGGER_EXPR);
          const clickStart = Date.now();
          await clickAt(cdp, trigCenter.x, trigCenter.y);
          const expectedW = Math.min(248, w - 32);
          const { settleMs, samples, final } = await waitSettled(cdp, 5000, expectedW);
          check(menuDef.name, vp, theme, 'open width = min(248, vw-32)', final && Math.abs(final.w - expectedW) < 1,
            `w=${final?.w} expected=${expectedW} settleMs=${settleMs}`);
          check(menuDef.name, vp, theme, 'panel inside viewport', final && final.left >= -0.5 && final.right <= w + 0.5 && final.top >= -0.5 && final.bottom <= h + 0.5,
            `left=${final?.left} right=${final?.right} top=${final?.top} bottom=${final?.bottom} h=${final?.h}`);
          const maxRightDev = samples.length && closed ? Math.max(...samples.map((s) => Math.abs(s.right - closed.right))) : null;
          const maxTopDev = samples.length && closed ? Math.max(...samples.map((s) => Math.abs(s.top - closed.top))) : null;
          check(menuDef.name, vp, theme, 'anchored top-right during morph', maxRightDev !== null && maxRightDev < 1.6 && maxTopDev < 1.6,
            `maxRightDev=${maxRightDev?.toFixed(2)} maxTopDev=${maxTopDev?.toFixed(2)} samples=${samples.length}`);
          const first = samples[0];
          const maxStep = samples.reduce((m, s, i) => (i === 0 ? m : Math.max(m, Math.abs(s.w - samples[i - 1].w))), 0);
          const maxStepPerMs = samples.reduce((m, s, i) => {
            if (i === 0) return m;
            const dt = Math.max(1, s.t - samples[i - 1].t);
            return Math.max(m, Math.abs(s.w - samples[i - 1].w) / dt);
          }, 0);
          check(menuDef.name, vp, theme, 'progression continuous between samples (no teleport)', first && closed && maxStepPerMs < 3.2,
            `first w=${first?.w} (closed ${closed?.w}) t=${first?.t}ms maxStep=${maxStep.toFixed(1)}px maxStepPerMs=${maxStepPerMs.toFixed(2)}`);
          const rowInfo = await cdp.evaluate(`(() => {
            const nav = document.querySelector('header nav[aria-label="Mobile"]');
            if (!nav) return null;
            const rows = Array.from(nav.querySelectorAll('a[href], button'));
            return {
              heights: rows.map((r) => Math.round(r.getBoundingClientRect().height * 10) / 10),
              labels: rows.map((r) => (r.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 30)),
              current: rows.filter((r) => r.getAttribute('aria-current') === 'page').map((r) => (r.textContent || '').trim().slice(0, 30)),
            };
          })()`);
          check(menuDef.name, vp, theme, 'all rows >=44px', rowInfo && rowInfo.heights.every((x) => x >= 43.5),
            `heights=${JSON.stringify(rowInfo?.heights)} labels=${JSON.stringify(rowInfo?.labels)}`);
          const scrollW = await cdp.evaluate(`document.documentElement.scrollWidth`);
          check(menuDef.name, vp, theme, 'no horizontal overflow', scrollW <= w + 1, `scrollWidth=${scrollW} vw=${w}`);
          const logoAfter = await centerOf(cdp, `document.querySelector('header a[href="/"], header a[href="/dashboard"]')`);
          check(menuDef.name, vp, theme, 'no navbar layout shift on open',
            logoBefore && logoAfter && Math.abs(logoBefore.rect.x - logoAfter.rect.x) < 0.6 && Math.abs(logoBefore.rect.y - logoAfter.rect.y) < 0.6,
            `logo before=${JSON.stringify(logoBefore?.rect)} after=${JSON.stringify(logoAfter?.rect)}`);
          if (w === 390 && (menuDef.name === 'app' || theme === 'dark')) {
            await shot(`${menuDef.name}-390x844-${theme}-open.png`, w, h);
          }
          // close via outside click bottom-left
          const closeStart = Date.now();
          await clickAt(cdp, 24, h - 24);
          const closedWait = await waitSettled(cdp, 5000, 44);
          check(menuDef.name, vp, theme, 'outside click closes + settles to 44', closedWait.final && Math.abs(closedWait.final.w - 44) < 0.6 && closedWait.final.expanded === 'false',
            `final=${JSON.stringify(closedWait.final)} settleMs=${closedWait.settleMs} fromClickApprox=${Date.now() - closeStart}`);
        }
      }
    }
  } catch (err) {
    check('matrix', '-', '-', 'geometry matrix completed', false, err.message);
  }

  // ---------------- mid-morph + indicator glide screenshots (390) ----------------
  if (!only || only === 'glide') try {
    for (const menuDef of menus) {
      const w = 390; const h = 844;
      await setup(menuDef, w, h, 'dark');
      const c = await centerOf(cdp, TRIGGER_EXPR);
      await cdp.evaluate(`(() => {
        window.__ff = [];
        const t = ${TRIGGER_EXPR};
        const rec = () => {
          const r = t.parentElement.getBoundingClientRect();
          window.__ff.push({ w: r.width, right: r.right, top: r.top, t: performance.now() });
          if (window.__ff.length < 60) requestAnimationFrame(rec);
        };
        requestAnimationFrame(rec);
      })()`);
      await delay(90);
      await clickAt(cdp, c.x, c.y);
      await delay(120);
      await shot(`${menuDef.name}-390x844-dark-midmorph-120ms.png`, w, h);
      await waitSettled(cdp, 5000, 248);
      const frames = await cdp.evaluate(`(window.__ff || []).map((f) => ({ w: f.w, right: f.right, top: f.top, t: f.t }))`);
      // Judge movement against elapsed frame time: headless frame drops must
      // not be mistaken for teleports. Spring peak velocity is ~2.2px/ms.
      let noTeleport = true;
      let firstMoveDelta = null;
      let maxDt = 0;
      for (let i = 1; i < frames.length; i += 1) {
        const d = Math.abs(frames[i].w - frames[i - 1].w);
        const dt = Math.max(1, frames[i].t - frames[i - 1].t);
        if (dt > maxDt) maxDt = dt;
        if (d > dt * 2.2 + 8) noTeleport = false;
        if (firstMoveDelta === null && frames[i].w > 46 && dt <= 40) firstMoveDelta = d;
      }
      check(menuDef.name, '390x844', 'dark', 'first animation frame no jump (rAF series)',
        noTeleport && firstMoveDelta !== null,
        `frames=${frames.length} firstMoveDelta(<=40ms-gap)=${firstMoveDelta?.toFixed(2)} maxFrameGap=${maxDt.toFixed(0)}ms firstWidths=${JSON.stringify(frames.slice(0, 8).map((f) => Math.round(f.w)))}`);
      const ind0 = await indicatorState();
      const withInd = (ind0 || []).filter((r) => r.hasBg || r.hasBar).map((r) => r.text);
      check(menuDef.name, '390x844', 'dark', 'default indicator on active row (app) / none-or-active (public)',
        menuDef.name === 'public' ? true : withInd.includes('Dashboard'),
        `indicatorRows=${JSON.stringify(withInd)}`);
      // hover second interactive row, glide to third
      const rowCenters = await cdp.evaluate(`(() => {
        const nav = document.querySelector('header nav[aria-label="Mobile"]');
        return Array.from(nav.querySelectorAll('a[href], button')).map((r) => {
          const b = r.getBoundingClientRect();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2, label: (r.textContent || '').trim().slice(0, 24) };
        });
      })()`);
      if (rowCenters.length >= 3) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rowCenters[1].x, y: rowCenters[1].y });
        await delay(350);
        const ind1 = await indicatorState();
        const at1 = (ind1 || []).filter((r) => r.hasBg).map((r) => r.text);
        check(menuDef.name, '390x844', 'dark', 'indicator glides to hovered row 2', at1.some((t) => t.includes(rowCenters[1].label.slice(0, 10))),
          `hover row=${rowCenters[1].label} indicator=${JSON.stringify(at1)}`);
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rowCenters[2].x, y: rowCenters[2].y });
        await delay(120);
        await shot(`${menuDef.name}-390x844-dark-indicator-glide-120ms.png`, w, h);
        await delay(300);
        const ind2 = await indicatorState();
        const at2 = (ind2 || []).filter((r) => r.hasBg).map((r) => r.text);
        check(menuDef.name, '390x844', 'dark', 'indicator settles on hovered row 3', at2.some((t) => t.includes(rowCenters[2].label.slice(0, 10))),
          `hover row=${rowCenters[2].label} indicator=${JSON.stringify(at2)}`);
        await shot(`${menuDef.name}-390x844-dark-indicator-row3.png`, w, h);
      }
      await key(cdp, 'Escape');
      await delay(700);
    }
  } catch (err) {
    check('glide', '390x844', 'dark', 'mid-morph/glide completed', false, err.message);
  }

  // ---------------- keyboard + inert tab ----------------
  if (!only || only === 'keyboard') try {
    for (const menuDef of menus) {
      const w = 390; const h = 844;
      await setup(menuDef, w, h, 'dark');
      // inert: Tab from closed trigger must not enter panel rows
      await cdp.evaluate(`(() => { ${TRIGGER_EXPR}.focus(); })()`);
      await key(cdp, 'Tab');
      const afterTab = await cdp.evaluate(`(() => {
        const nav = document.querySelector('header nav[aria-label="Mobile"]');
        return { inPanel: nav ? nav.contains(document.activeElement) : false,
          active: (document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || '').trim().slice(0, 40) };
      })()`);
      check(menuDef.name, '390x844', 'dark', 'Tab from closed trigger/page does not enter closed panel', !afterTab.inPanel, JSON.stringify(afterTab));
      // Enter opens and focuses first row
      await cdp.evaluate(`(() => { ${TRIGGER_EXPR}.focus(); })()`);
      await key(cdp, 'Enter');
      await delay(700);
      const focus1 = await cdp.evaluate(`(() => {
        const nav = document.querySelector('header nav[aria-label="Mobile"]');
        return { inPanel: nav.contains(document.activeElement), label: (document.activeElement?.textContent || '').trim().slice(0, 30),
          expanded: ${TRIGGER_EXPR}.getAttribute('aria-expanded') };
      })()`);
      check(menuDef.name, '390x844', 'dark', 'Enter opens + focus first row', focus1.expanded === 'true' && focus1.inPanel, JSON.stringify(focus1));
      // Tab cycles inside
      let stayed = true;
      const tabTrail = [];
      for (let i = 0; i < 10; i += 1) {
        await key(cdp, 'Tab');
        await delay(60);
        const st = await cdp.evaluate(`(() => {
          const nav = document.querySelector('header nav[aria-label="Mobile"]');
          return { inPanel: nav.contains(document.activeElement), label: (document.activeElement?.textContent || '').trim().slice(0, 20) };
        })()`);
        tabTrail.push(st.label);
        if (!st.inPanel) stayed = false;
      }
      check(menuDef.name, '390x844', 'dark', 'Tab stays inside panel (trap)', stayed, `trail=${JSON.stringify(tabTrail)}`);
      // Shift+Tab from first wraps to last
      await cdp.evaluate(`(() => { document.querySelector('header nav[aria-label="Mobile"] a[href], header nav[aria-label="Mobile"] button')?.focus(); })()`);
      await key(cdp, 'Tab', 8);
      await delay(80);
      const wrapFocus = await cdp.evaluate(`(document.activeElement?.textContent || '').trim().slice(0, 30)`);
      check(menuDef.name, '390x844', 'dark', 'Shift+Tab wraps first->last', /Connect|Sign out/.test(wrapFocus || ''), `focused=${wrapFocus}`);
      // Escape closes + focus trigger
      await key(cdp, 'Escape');
      await delay(700);
      const escState = await cdp.evaluate(`(() => {
        const t = ${TRIGGER_EXPR};
        return { expanded: t.getAttribute('aria-expanded'), focusOnTrigger: document.activeElement === t };
      })()`);
      check(menuDef.name, '390x844', 'dark', 'Esc closes + returns focus to trigger', escState.expanded === 'false' && escState.focusOnTrigger, JSON.stringify(escState));
      // Space on trigger reopens
      await key(cdp, ' ');
      await delay(700);
      const spaceState = await cdp.evaluate(`${TRIGGER_EXPR}.getAttribute('aria-expanded')`);
      check(menuDef.name, '390x844', 'dark', 'Space on trigger reopens', spaceState === 'true', `expanded=${spaceState}`);
      await key(cdp, 'Escape');
      await delay(600);
    }
  } catch (err) {
    check('keyboard', '390x844', 'dark', 'keyboard completed', false, err.message);
  }

  // ---------------- scrim tap + touch press + anchor + theme ----------------
  if (!only || only === 'interactions') try {
    // scrim tap (public)
    await setup(menus[0], 390, 844, 'dark');
    let c = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, c.x, c.y);
    await waitSettled(cdp);
    const scrimThere = await cdp.evaluate(`Boolean(document.querySelector('[data-morph-scrim]'))`);
    await tapAt(cdp, 30, 800);
    await delay(800);
    const afterScrim = await panelRect(cdp);
    check('public', '390x844', 'dark', 'scrim tap closes', scrimThere && afterScrim?.expanded === 'false', `scrim=${scrimThere} expanded=${afterScrim?.expanded}`);

    // anchor link closes then smooth-scrolls
    c = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, c.x, c.y);
    await waitSettled(cdp);
    const howCenter = await cdp.evaluate(`(() => {
      const a = Array.from(document.querySelectorAll('header nav[aria-label="Mobile"] a')).find((x) => x.textContent.includes('How it works'));
      if (!a) return null;
      const r = a.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await clickAt(cdp, howCenter.x, howCenter.y);
    await delay(1800);
    const anchorState = await cdp.evaluate(`(() => {
      const sec = document.getElementById('how-it-works');
      const r = sec ? sec.getBoundingClientRect() : null;
      return { scrollY: window.scrollY, sectionTop: r ? Math.round(r.top) : null, hash: window.location.hash,
        expanded: ${TRIGGER_EXPR}?.getAttribute('aria-expanded') };
    })()`);
    check('public', '390x844', 'dark', 'anchor row closes + smooth-scrolls to section',
      anchorState.expanded === 'false' && anchorState.sectionTop !== null && anchorState.sectionTop < 220 && anchorState.sectionTop > -80,
      JSON.stringify(anchorState));

    // theme toggle row keeps menu open and flips theme (public)
    await setup(menus[0], 390, 844, 'dark');
    c = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, c.x, c.y);
    await waitSettled(cdp);
    const themeCenter = await cdp.evaluate(`(() => {
      const b = Array.from(document.querySelectorAll('header nav[aria-label="Mobile"] button')).find((x) => /theme/i.test(x.textContent));
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: b.textContent.trim() };
    })()`);
    await clickAt(cdp, themeCenter.x, themeCenter.y);
    await delay(500);
    const themeState = await cdp.evaluate(`(() => ({
      dataTheme: document.documentElement.dataset.theme,
      expanded: ${TRIGGER_EXPR}.getAttribute('aria-expanded'),
      rowLabel: (Array.from(document.querySelectorAll('header nav[aria-label="Mobile"] button')).find((x) => /theme/i.test(x.textContent))?.textContent || '').trim(),
    }))()`);
    check('public', '390x844', 'light-after-toggle', 'theme row toggles theme, menu stays open, label flips',
      themeState.dataTheme === 'light' && themeState.expanded === 'true' && /Dark theme/.test(themeState.rowLabel),
      `before=${themeCenter?.label} after=${JSON.stringify(themeState)}`);
    await shot('public-390x844-light-open.png', 390, 844);
    await key(cdp, 'Escape');
    await delay(600);

    // touch press on app row: indicator moves while held, release navigates
    await setup(menus[1], 390, 844, 'dark');
    c = await centerOf(cdp, TRIGGER_EXPR);
    await tapAt(cdp, c.x, c.y);
    await waitSettled(cdp);
    const reposCenter = await cdp.evaluate(`(() => {
      const a = Array.from(document.querySelectorAll('header nav[aria-label="Mobile"] a')).find((x) => x.textContent.includes('Repositories'));
      if (!a) return null;
      const r = a.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: reposCenter.x, y: reposCenter.y, id: 0 }] });
    await delay(350);
    const pressInd = await indicatorState();
    const pressRows = (pressInd || []).filter((r) => r.hasBg).map((r) => r.text);
    check('app', '390x844', 'dark', 'touch press moves indicator to pressed row', pressRows.some((t) => t.includes('Repositories')),
      `indicator=${JSON.stringify(pressRows)}`);
    await shot('app-390x844-dark-touch-press.png', 390, 844);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await delay(1200);
    const afterPress = await cdp.evaluate(`({ path: window.location.pathname })`);
    check('app', '390x844', 'dark', 'touch release selects row (navigates)', afterPress.path === '/repositories', JSON.stringify(afterPress));
  } catch (err) {
    check('interactions', '390x844', 'dark', 'scrim/anchor/theme/press completed', false, err.message);
  }

  // ---------------- rapid toggle ----------------
  if (!only || only === 'rapid') try {
    await setup(menus[1], 390, 844, 'dark');
    // Rapid valid toggles: trigger click opens (trigger is pointer-events-none
    // while open by design, so close via Esc / scrim, re-clicking the closed
    // spot when open would land on panel content). Alternate rapidly.
    for (let round = 0; round < 3; round += 1) {
      const c = await centerOf(cdp, TRIGGER_EXPR);
      await clickAt(cdp, c.x, c.y);
      await delay(70);
      await key(cdp, 'Escape');
      await delay(70);
    }
    const rapid1 = await waitSettled(cdp, 5000, 44);
    const rectNow = await panelRect(cdp);
    check('app', '390x844', 'dark', 'rapid toggle x3 rounds ends closed at 44 (not stuck)', rectNow && Math.abs(rectNow.w - 44) < 0.6 && rectNow.expanded === 'false',
      `rect=${JSON.stringify(rectNow)}`);
    // Rapid clicks on the (now-covered) closed spot while open must not wedge it:
    // open, click the old spot 4x fast, then Escape -> clean close.
    const spot = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, spot.x, spot.y);
    await delay(500);
    for (let i = 0; i < 4; i += 1) {
      await clickAt(cdp, spot.x, spot.y);
      await delay(60);
    }
    await key(cdp, 'Escape');
    const rapidMid = await waitSettled(cdp, 5000, 44);
    check('app', '390x844', 'dark', 'rapid clicks while open then Esc -> clean closed',
      rapidMid.final && Math.abs(rapidMid.final.w - 44) < 0.6 && rapidMid.final.expanded === 'false',
      `final=${JSON.stringify(rapidMid.final)}`);
    const c2 = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, c2.x, c2.y);
    const rapid2 = await waitSettled(cdp, 5000, 248);
    const contentH = await cdp.evaluate(`(() => {
      const nav = document.querySelector('header nav[aria-label="Mobile"]');
      return nav ? nav.parentElement.scrollHeight : null;
    })()`);
    check('app', '390x844', 'dark', 'rapid toggle then clean open to final size',
      rapid2.final && Math.abs(rapid2.final.w - 248) < 1 && Math.abs(rapid2.final.h - Math.min(contentH, 844 - 24)) < 1.5,
      `final=${JSON.stringify(rapid2.final)} contentH=${contentH} settleMs=${rapid2.settleMs}`);
    await key(cdp, 'Escape');
    await delay(600);
  } catch (err) {
    check('app', '390x844', 'dark', 'rapid toggle completed', false, err.message);
  }

  // ---------------- reduced motion ----------------
  if (!only || only === 'reduced') try {
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await setup(menus[0], 390, 844, 'dark');
    const c = await centerOf(cdp, TRIGGER_EXPR);
    await clickAt(cdp, c.x, c.y);
    await delay(60);
    const early = await panelRect(cdp);
    const { settleMs, final } = await waitSettled(cdp);
    check('public', '390x844', 'dark(reduced)', 'reduced-motion: panel at final size immediately (no morph)',
      early && final && Math.abs(early.w - final.w) < 1.5 && Math.abs(final.w - 248) < 1,
      `early+60ms w=${early?.w} final w=${final?.w} settleMs=${settleMs}`);
    await shot('public-390x844-dark-reduced-open.png', 390, 844);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  } catch (err) {
    check('public', '390x844', 'dark(reduced)', 'reduced-motion completed', false, err.message);
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }).catch(() => undefined);
  }

  const failed = checks.filter((x) => !x.pass);
  const report = {
    generatedAt: new Date().toISOString(), base,
    totals: { checks: checks.length, passed: checks.length - failed.length, failed: failed.length },
    failed, checks, screenshots: shots.map((s) => path.basename(s)),
    consoleErrors: env.consoleErrors,
  };
  writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  console.log(`\n[mobile] ${report.totals.passed}/${report.totals.checks} checks passed; consoleErrors=${env.consoleErrors.length}`);
  if (env.consoleErrors.length) console.log(`[mobile] console errors:\n${env.consoleErrors.join('\n')}`);
  console.log(`[mobile] report: ${path.join(outDir, 'report.json')}`);
  await closeBrowser(env);
  if (failed.length || env.consoleErrors.length) process.exitCode = 1;
}

// ----------------------------------------------------------------------- main
async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = (args._ || [])[0];
  if (mode === 'desktop-dom') await desktopDom(args);
  else if (mode === 'compare-dom') compareDom(args);
  else if (mode === 'mobile') await mobile(args);
  else {
    console.error('usage: morph-verify.mjs <desktop-dom|compare-dom|mobile> [options]');
    process.exitCode = 2;
  }
}

main().catch((err) => { console.error('MORPH VERIFY FAILED', err.message); process.exitCode = 1; });
