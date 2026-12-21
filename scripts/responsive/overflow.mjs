// Phone overflow scanner.
//
//   node scripts/responsive/overflow.mjs --base <url> [options]
//
// For each page at each width, lists every element whose
// getBoundingClientRect().right exceeds document.documentElement.clientWidth
// (or whose left is < 0), plus the document-level horizontal scroll width.
// Fixtures are intercepted inside this script.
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

const PHONE_WIDTHS = [320, 360, 375, 390, 412, 430, 480, 600, 768];
const LANDSCAPE = [
  [667, 375],
  [844, 390],
];
const ALL_PAGES = [...PUBLIC_PAGES, ...APP_PAGES];

const SCAN_EXPR = `(() => {
  const docEl = document.documentElement;
  const clientW = docEl.clientWidth;
  const offenders = [];
  const desc = (el) => {
    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === 1 && depth < 6) {
      let s = node.tagName.toLowerCase();
      if (node.id) { s += '#' + node.id; parts.unshift(s); break; }
      const cls = (typeof node.className === 'string' ? node.className : '')
        .split(/\\s+/).filter(Boolean).slice(0, 4).join('.');
      if (cls) s += '.' + cls;
      parts.unshift(s);
      node = node.parentElement;
      depth += 1;
    }
    return parts.join(' > ');
  };
  // An element is only a real offender when no ancestor clips or scrolls it.
  const clipper = (el) => {
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const cs = getComputedStyle(p);
      const ox = cs.overflowX;
      if (ox === 'hidden' || ox === 'clip' || ox === 'auto' || ox === 'scroll' || ox === 'overlay') {
        const pr = p.getBoundingClientRect();
        const right = pr.right - parseFloat(cs.borderRightWidth || 0);
        const left = pr.left + parseFloat(cs.borderLeftWidth || 0);
        if (el.getBoundingClientRect().right > right + 0.5 || el.getBoundingClientRect().left < left - 0.5) {
          return p;
        }
      }
      p = p.parentElement;
    }
    return null;
  };
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const over = r.right - clientW;
    const under = -r.left;
    if (over > 0.5 || under > 0.5) {
      const cl = clipper(el);
      offenders.push({
        selector: desc(el),
        tag: el.tagName,
        text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 70),
        left: Math.round(r.left * 10) / 10,
        right: Math.round(r.right * 10) / 10,
        width: Math.round(r.width * 10) / 10,
        overflowRight: Math.round(over * 10) / 10,
        overflowLeft: Math.round(under * 10) / 10,
        position: cs.position,
        clippedBy: cl ? desc(cl) : null,
      });
    }
  }
  return {
    clientWidth: clientW,
    docScrollWidth: docEl.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    offenders,
  };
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
    if (val === undefined || val.startsWith('--')) {
      out[key] = true;
      continue;
    }
    out[key] = val;
    i += 1;
  }
  return out;
}

const HELP = `overflow: phone horizontal-overflow scanner

Usage:
  node scripts/responsive/overflow.mjs --base <url> [--out <file.json>] [options]

Options:
  --base <url>     Dev server URL (default http://localhost:5173)
  --widths <list>  Comma list of widths (default ${PHONE_WIDTHS.join(',')})
  --pages <list>   Comma list of page slugs (default all)
  --themes <list>  Comma list (default dark,light)
  --port <n>       CDP port (default 9361)
  --classic-scroll Do NOT hide scrollbars (classic 15-17px window scrollbar)
  --out <file>     Optional JSON report
`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(HELP);
    return;
  }
  const base = String(args.base || 'http://localhost:5173').replace(/\/+$/, '');
  const port = Number(args.port || 9361);
  const widths = String(args.widths || PHONE_WIDTHS.join(','))
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  const themes = String(args.themes || 'dark,light')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const slugs = args.pages
    ? new Set(String(args.pages).split(',').map((s) => s.trim()).filter(Boolean))
    : null;
  const pages = ALL_PAGES.filter((p) => !slugs || slugs.has(p.slug));

  const probe = await fetch(base + '/').then((r) => r.status).catch(() => 0);
  if (!probe) throw new Error(`dev server not reachable at ${base}`);

  const env = await launch(port, { hideScrollbars: !args['classic-scroll'] });
  const { cdp } = env;
  const results = [];
  let totalOffenders = 0;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, 1280, 800);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });

    const viewports = [
      ...widths.map((w) => ({ width: w, height: Math.max(560, Math.round(w * 1.8)) })),
      ...LANDSCAPE.map(([w, h]) => ({ width: w, height: h, landscape: true })),
    ];

    for (const vp of viewports) {
      for (const page of pages) {
        for (const theme of themes) {
          await setViewport(cdp, vp.width, vp.height);
          await cdp
            .evaluate(`localStorage.setItem('repoready-theme', ${JSON.stringify(theme)})`)
            .catch(() => undefined);
          await navigateReady(cdp, base + page.url, { settle: 700 });
          const scan = await cdp.evaluate(SCAN_EXPR);
          const entry = {
            page: page.slug,
            url: page.url,
            theme,
            width: vp.width,
            height: vp.height,
            landscape: Boolean(vp.landscape),
            clientWidth: scan.clientWidth,
            docScrollWidth: scan.docScrollWidth,
            bodyScrollWidth: scan.bodyScrollWidth,
            offenders: scan.offenders,
          };
          results.push(entry);
          const outside = scan.offenders.filter((o) => !o.clippedBy);
          const inside = scan.offenders.length - outside.length;
          if (outside.length || scan.docScrollWidth > scan.clientWidth + 1) {
            totalOffenders += outside.length + (scan.docScrollWidth > scan.clientWidth + 1 ? 1 : 0);
            console.log(
              `[OVERFLOW] ${page.slug} ${vp.width}px ${theme}: ${outside.length} outside (doc scrollWidth=${scan.docScrollWidth} vs client=${scan.clientWidth})`
            );
            for (const o of outside.slice(0, 12)) {
              console.log(
                `    - ${o.selector} | right=${o.right} w=${o.width} over=${o.overflowRight} pos=${o.position} | "${o.text}"`
              );
            }
            if (inside) console.log(`    (${inside} more inside intended scrollers)`);
          } else if (scan.offenders.length) {
            console.log(
              `[ok-scroller] ${page.slug} ${vp.width}px ${theme}: ${scan.offenders.length} inside intended scrollers`
            );
          } else {
            console.log(`[ok] ${page.slug} ${vp.width}px ${theme}`);
          }
        }
      }
    }
  } finally {
    await closeBrowser(env);
  }

  if (args.out) {
    const fs = await import('node:fs');
    const p = path.resolve(String(args.out));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
    console.log(`[overflow] wrote ${p}`);
  }
  console.log(`[overflow] TOTAL out-of-viewport offenders = ${totalOffenders}`);
  if (totalOffenders > 0) process.exitCode = 1;
  else console.log('[overflow] PASS: 0 elements past the viewport');
}

main().catch((err) => {
  console.error('OVERFLOW FAILED', err.message);
  process.exitCode = 1;
});
