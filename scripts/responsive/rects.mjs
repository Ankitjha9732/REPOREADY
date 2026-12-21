// Element-level laptop snapshot harness.
//
//   node scripts/responsive/rects.mjs --base <url> --out <file.json> [options]
//   node scripts/responsive/rects.mjs --diff <baseline.json> <current.json> [--out report.json]
//
// Records every element's getBoundingClientRect() plus key computed styles for
// each page x viewport x theme x scroll state, after fonts load, with CSS
// animations disabled and the WebGL canvas hidden. App pages get their data
// from the in-script /api interception (fixtures.mjs) -- never from the app.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { APP_PAGES, PUBLIC_PAGES } from './fixtures.mjs';
import {
  closeBrowser,
  delay,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const LAPTOP_SIZES = ['1280x720', '1440x900', '1536x864', '1920x1080'];
const ALL_PAGES = [...PUBLIC_PAGES, ...APP_PAGES];

const COMPUTED_PROPS = [
  'display', 'position', 'visibility', 'opacity', 'overflow', 'overflowX', 'overflowY',
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
  'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'backgroundColor', 'color', 'borderTopWidth', 'borderRightWidth',
  'borderBottomWidth', 'borderLeftWidth', 'borderTopColor', 'borderRadius',
  'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign',
  'boxShadow', 'transform', 'textTransform', 'whiteSpace', 'flexDirection',
  'alignItems', 'justifyContent', 'gap', 'zIndex', 'top', 'right', 'bottom', 'left',
  'gridTemplateColumns', 'flexWrap', 'backdropFilter',
];

const DUMP_EXPR = `(() => {
  const props = ${JSON.stringify(COMPUTED_PROPS)};
  const out = [];
  const walk = (el, pathStr) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const attrs = {};
    for (const a of el.attributes || []) {
      if (a.name === 'style') continue;
      // Vite stamps ?t=<ms> on module URLs after an HMR reload; not a layout change.
      attrs[a.name] = (a.name === 'src' || a.name === 'href')
        ? a.value.replace(/([?&])t=\\d+&?/, '$1').replace(/[?&]$/, '')
        : a.value;
    }
    const computed = {};
    for (const p of props) computed[p] = cs.getPropertyValue(p);
    out.push({
      path: pathStr,
      tag: el.tagName,
      attrs,
      text: el.children.length === 0 ? (el.textContent || '').trim().slice(0, 120) : '',
      rect: {
        x: Math.round(r.x * 100) / 100,
        y: Math.round(r.y * 100) / 100,
        w: Math.round(r.width * 100) / 100,
        h: Math.round(r.height * 100) / 100,
      },
      display: cs.display,
      computed,
    });
    const kids = el.children;
    for (let i = 0; i < kids.length; i += 1) walk(kids[i], pathStr + '/' + i);
  };
  walk(document.documentElement, '0');
  return out;
})()`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      (out._ = out._ || []).push(a);
      continue;
    }
    const key = a.slice(2);
    const val = argv[i + 1];
    if (key === 'diff' || val === undefined || val.startsWith('--')) {
      out[key] = true;
      continue;
    }
    out[key] = val;
    i += 1;
  }
  return out;
}

const HELP = `rects: element-level snapshot + diff

Usage:
  node scripts/responsive/rects.mjs --base <url> --out <file.json> [options]
  node scripts/responsive/rects.mjs --diff <a.json> <b.json> [--out report.json]

Capture options:
  --base <url>      Dev server URL (default http://localhost:5173)
  --out <file>      Output JSON (required for capture)
  --pages <list>    Comma list of page slugs (default all)
  --widths <list>   Comma list of WxH (default ${LAPTOP_SIZES.join(',')})
  --themes <list>   Comma list (default dark,light)
  --states <list>   Comma list of scroll states: top,scrolled (default both)
  --port <n>        CDP port (default 9360)
  --classic-scroll  Do NOT hide scrollbars (classic 15-17px window scrollbar)
  --help            Show help
`;

async function capture(args) {
  const base = String(args.base || 'http://localhost:5173').replace(/\/+$/, '');
  const out = path.resolve(String(args.out));
  const port = Number(args.port || 9360);
  const sizes = String(args.widths || LAPTOP_SIZES.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = /^(\d+)x(\d+)$/.exec(s);
      if (!m) throw new Error(`bad size "${s}"`);
      return { width: Number(m[1]), height: Number(m[2]) };
    });
  const themes = String(args.themes || 'dark,light')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const states = String(args.states || 'top,scrolled')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const slugs = args.pages
    ? new Set(String(args.pages).split(',').map((s) => s.trim()).filter(Boolean))
    : null;
  const pages = ALL_PAGES.filter((p) => !slugs || slugs.has(p.slug));

  const probe = await fetch(base + '/').then((r) => r.status).catch(() => 0);
  if (!probe) throw new Error(`dev server not reachable at ${base} (start it first)`);

  const env = await launch(port, { hideScrollbars: !args['classic-scroll'] });
  const { cdp } = env;
  const cases = [];
  try {
    await installFixtures(cdp);
    await setViewport(cdp, 1280, 800);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });

    for (const size of sizes) {
      for (const page of pages) {
        for (const theme of themes) {
          await setViewport(cdp, size.width, size.height);
          await cdp
            .evaluate(`localStorage.setItem('repoready-theme', ${JSON.stringify(theme)})`)
            .catch(() => undefined);
          await navigateReady(cdp, base + page.url, { settle: 800 });
          for (const state of states) {
            const scrollY = state === 'top' ? 0 : 500;
            await cdp.evaluate(`window.scrollTo(0, ${scrollY}); true`, false);
            await delay(250);
            const actual = await cdp.evaluate('Math.round(window.scrollY)').catch(() => 0);
            const elements = await cdp.evaluate(DUMP_EXPR);
            const scrollbar = await cdp.evaluate(
              'window.innerWidth - document.documentElement.clientWidth'
            ).catch(() => 0);
            cases.push({
              page: page.slug,
              url: page.url,
              theme,
              state,
              width: size.width,
              height: size.height,
              scrollY: actual,
              scrollbar,
              elementCount: elements.length,
              elements,
            });
            console.log(
              `[rects] ${page.slug} ${size.width}x${size.height} ${theme}/${state}: ${elements.length} elements (scrollY=${actual}, scrollbar=${scrollbar})`
            );
          }
        }
      }
    }
  } finally {
    await closeBrowser(env);
  }

  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(
    out,
    JSON.stringify({ generatedAt: new Date().toISOString(), base, cases }, null, 0)
  );
  console.log(`[rects] wrote ${out} (${cases.length} cases)`);
}

function diff(args) {
  const [aFile, bFile] = args._ || [];
  if (!aFile || !bFile) {
    console.error('usage: rects.mjs --diff <a.json> <b.json> [--out report.json]');
    process.exitCode = 2;
    return;
  }
  const a = JSON.parse(readFileSync(path.resolve(aFile), 'utf8'));
  const b = JSON.parse(readFileSync(path.resolve(bFile), 'utf8'));
  const report = { baseline: aFile, current: bFile, cases: [], totalChangedElements: 0 };
  const key = (c) => `${c.page}|${c.width}x${c.height}|${c.theme}|${c.state}`;
  const mapB = new Map(b.cases.map((c) => [key(c), c]));
  let total = 0;

  for (const ca of a.cases) {
    const cb = mapB.get(key(ca));
    if (!cb) {
      report.cases.push({ case: key(ca), error: 'missing in current' });
      total += 1;
      continue;
    }
    const ebMap = new Map(cb.elements.map((e) => [e.path, e]));
    const changed = [];
    const removed = [];
    const added = [];

    for (const ea of ca.elements) {
      const eb = ebMap.get(ea.path);
      if (!eb) {
        removed.push({ path: ea.path, tag: ea.tag, display: ea.display, text: ea.text });
        continue;
      }
      const diffs = [];
      if (ea.tag !== eb.tag) diffs.push(`tag ${ea.tag} -> ${eb.tag}`);
      for (const k of new Set([...Object.keys(ea.attrs), ...Object.keys(eb.attrs)])) {
        if (ea.attrs[k] !== eb.attrs[k]) {
          diffs.push(`attr ${k}: ${JSON.stringify(ea.attrs[k])} -> ${JSON.stringify(eb.attrs[k])}`);
        }
      }
      if (ea.text !== eb.text) diffs.push(`text: ${JSON.stringify(ea.text)} -> ${JSON.stringify(eb.text)}`);
      for (const k of new Set([...Object.keys(ea.computed), ...Object.keys(eb.computed)])) {
        if (ea.computed[k] !== eb.computed[k]) {
          diffs.push(`computed ${k}: ${ea.computed[k]} -> ${eb.computed[k]}`);
        }
      }
      for (const k of ['x', 'y', 'w', 'h']) {
        if (Math.abs(ea.rect[k] - eb.rect[k]) > 0.01) {
          diffs.push(`rect.${k}: ${ea.rect[k]} -> ${eb.rect[k]}`);
        }
      }
      if (diffs.length) changed.push({ path: ea.path, tag: ea.tag, display: ea.display, text: ea.text, diffs });
    }
    for (const eb of cb.elements) {
      if (!ca.elements.some((e) => e.path === eb.path)) {
        added.push({ path: eb.path, tag: eb.tag, display: eb.display, text: eb.text });
      }
    }
    total += changed.length + removed.length + added.length;
    report.cases.push({
      case: key(ca),
      counts: { baseline: ca.elements.length, current: cb.elements.length, changed: changed.length, removed: removed.length, added: added.length },
      changed,
      removed,
      added,
    });
    console.log(
      `[diff] ${key(ca)}: changed=${changed.length} removed=${removed.length} added=${added.length}`
    );
  }

  report.totalChangedElements = total;
  const out = path.resolve(String(args.out || path.dirname(path.resolve(bFile)) + '/rects-diff.json'));
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`[diff] TOTAL changed elements = ${total} -> ${out}`);
  if (total > 0) process.exitCode = 1;
  else console.log('[diff] PASS: 0 changed elements');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  if (args.diff) {
    diff({ ...args, _: args._ });
    return;
  }
  if (!args.out || typeof args.out !== 'string') {
    process.stderr.write('missing --out <file>\n\n' + HELP);
    process.exitCode = 2;
    return;
  }
  await capture(args);
}

main().catch((err) => {
  console.error('RECTS FAILED', err.message);
  process.exitCode = 1;
});
