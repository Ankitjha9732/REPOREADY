// Phone page audit: gutter crossings, small tap targets, input font sizes,
// truncated headings.
//
//   node scripts/responsive/audit.mjs --base <url> [--widths 320,390] [--pages slug,slug]
import path from 'node:path';
import { APP_PAGES, PUBLIC_PAGES } from './fixtures.mjs';
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const ALL_PAGES = [...PUBLIC_PAGES, ...APP_PAGES];

const SCAN = `(() => {
  const docEl = document.documentElement;
  const clientW = docEl.clientWidth;
  const gutter = clientW <= 480 ? 16 : 20;
  const desc = (el) => {
    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === 1 && depth < 5) {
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
  const hiddenByAncestor = (el) => {
    let p = el;
    while (p && p !== document.documentElement) {
      if (p.hasAttribute && p.hasAttribute('inert')) return true;
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return true;
      p = p.parentElement;
    }
    return false;
  };
  const clipper = (el) => {
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const cs = getComputedStyle(p);
      const ox = cs.overflowX;
      if (ox === 'hidden' || ox === 'clip' || ox === 'auto' || ox === 'scroll' || ox === 'overlay') {
        const pr = p.getBoundingClientRect();
        if (el.getBoundingClientRect().right > pr.right + 0.5 || el.getBoundingClientRect().left < pr.left - 0.5) return p;
      }
      p = p.parentElement;
    }
    return null;
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    if (hiddenByAncestor(el)) return false;
    return true;
  };
  const gutterHits = [];
  const smallTargets = [];
  const smallInputs = [];
  const clippedHeadings = [];
  for (const el of document.querySelectorAll('main *, header *, footer *')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const insideMain = Boolean(el.closest('main'));
    // gutter crossing: element starts after the left gutter but its right edge
    // crosses the right gutter line without touching the viewport edge.
    if (insideMain && cs.position !== 'fixed' && cs.position !== 'absolute' && !clipper(el)) {
      const gutterRight = clientW - gutter;
      if (r.right > gutterRight + 1 && r.right < clientW - 0.5 && r.left > gutter - 1) {
        gutterHits.push({ sel: desc(el), right: Math.round(r.right * 10) / 10, left: Math.round(r.left * 10) / 10, w: Math.round(r.width * 10) / 10, text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 50) });
      }
    }
    if (el.matches('a, button, [role="button"], input, select, textarea') && cs.display !== 'inline') {
      if (el.matches('input[type="hidden"]')) continue;
      if (el.matches('a') && el.closest('p')) continue;
      const hit = el.closest('button, a, [role="button"]');
      const t = hit || el;
      const tr = t.getBoundingClientRect();
      if (tr.height < 43.5 || tr.width < 43.5) {
        smallTargets.push({ sel: desc(t), w: Math.round(tr.width * 10) / 10, h: Math.round(tr.height * 10) / 10, text: (t.getAttribute('aria-label') || t.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40) });
      }
    }
    if (el.matches('input, textarea, select')) {
      const fs = parseFloat(cs.fontSize);
      const type = (el.getAttribute('type') || '').toLowerCase();
      if (!['checkbox', 'radio', 'range', 'hidden', 'file'].includes(type) && fs < 15.9) {
        smallInputs.push({ sel: desc(el), fs: Math.round(fs * 10) / 10, text: (el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').slice(0, 40) });
      }
    }
    if (el.matches('h1, h2, h3, h4')) {
      const truncated = (typeof el.className === 'string' && /truncate|line-clamp-1/.test(el.className)) || el.scrollWidth > el.clientWidth + 1;
      if (truncated) {
        clippedHeadings.push({ sel: desc(el), fs: cs.fontSize, sw: el.scrollWidth, cw: el.clientWidth, text: (el.textContent || '').trim().slice(0, 60) });
      }
    }
  }
  const uniq = (arr, key) => { const m = new Map(); for (const a of arr) { const k = key(a); if (!m.has(k)) m.set(k, a); } return [...m.values()]; };
  return {
    clientWidth: clientW,
    gutter,
    gutterHits: uniq(gutterHits, (a) => a.sel + a.right).slice(0, 12),
    smallTargets: uniq(smallTargets, (a) => a.sel + a.w + 'x' + a.h).slice(0, 20),
    smallInputs: uniq(smallInputs, (a) => a.sel + a.fs),
    clippedHeadings: uniq(clippedHeadings, (a) => a.sel + a.text).slice(0, 10),
  };
})()`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const base = String(args.base || 'http://localhost:5197').replace(/\/+$/, '');
  const widths = String(args.widths || '320,390').split(',').map((s) => Number(s.trim())).filter(Number.isFinite);
  const slugs = args.pages ? new Set(String(args.pages).split(',').map((s) => s.trim())) : null;
  const pages = ALL_PAGES.filter((p) => !slugs || slugs.has(p.slug));
  const env = await launch(Number(args.port || 9369), { hideScrollbars: true });
  const { cdp } = env;
  const report = [];
  try {
    await installFixtures(cdp);
    await setViewport(cdp, 1280, 800);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await cdp.evaluate(`localStorage.setItem('repoready-theme','dark')`).catch(() => undefined);
    for (const width of widths) {
      for (const page of pages) {
        await setViewport(cdp, width, Math.max(640, Math.round(width * 1.9)));
        await navigateReady(cdp, base + page.url, { settle: 700 });
        const r = await cdp.evaluate(SCAN);
        report.push({ page: page.slug, width, ...r });
        const parts = [];
        if (r.gutterHits.length) parts.push(`gutter=${r.gutterHits.length}`);
        if (r.smallTargets.length) parts.push(`targets=${r.smallTargets.length}`);
        if (r.smallInputs.length) parts.push(`inputs=${r.smallInputs.length}`);
        if (r.clippedHeadings.length) parts.push(`headings=${r.clippedHeadings.length}`);
        console.log(`[audit] ${page.slug} @${width} ${parts.length ? parts.join(' ') : 'clean'}`);
        for (const g of r.gutterHits.slice(0, 4)) console.log(`   gutter: ${g.sel} right=${g.right} w=${g.w} | ${g.text}`);
        for (const t of r.smallTargets.slice(0, 8)) console.log(`   target: ${t.sel} ${t.w}x${t.h} | ${t.text}`);
        for (const s of r.smallInputs) console.log(`   input: ${s.sel} fs=${s.fs}`);
        for (const h of r.clippedHeadings) console.log(`   heading: ${h.sel} fs=${h.fs} sw=${h.sw}/cw=${h.cw} | ${h.text}`);
      }
    }
  } finally {
    await closeBrowser(env);
  }
  if (args.out) {
    const fs = await import('node:fs');
    fs.writeFileSync(path.resolve(String(args.out)), JSON.stringify(report, null, 2));
  }
}

main().catch((e) => {
  console.error('AUDIT FAILED', e.message);
  process.exitCode = 1;
});
