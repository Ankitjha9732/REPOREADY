// Probe: elements whose content is wider than their own box (internal overflow)
// and the exact gutter/geometry of key page blocks. Diagnostic only.
import { APP_PAGES, PUBLIC_PAGES } from './fixtures.mjs';
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const PROBE_EXPR = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      const cls = typeof el.className === 'string' ? el.className.split(/\\s+/).slice(0, 4).join('.') : '';
      out.push({
        sel: (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '')).slice(0, 110),
        sw: el.scrollWidth,
        cw: el.clientWidth,
        ox: cs.overflowX,
        txt: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60),
      });
    }
  }
  const rect = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, w: Math.round(r.width * 10) / 10 };
  };
  return {
    doc: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth },
    internal: out,
    geometry: {
      main: rect('main'),
      header: rect('header'),
      firstCard: rect('main a.group'),
      cards: Array.from(document.querySelectorAll('main a.group')).slice(0, 3).map((el) => {
        const r = el.getBoundingClientRect();
        return { left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, w: Math.round(r.width * 10) / 10 };
      }),
    },
  };
})()`;

async function main() {
  const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
  const width = Number(process.argv[3] || 360);
  const urlPath = process.argv[4] || '/repositories';
  const env = await launch(9363, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, width, 800);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await cdp.evaluate(`localStorage.setItem('repoready-theme', 'dark')`).catch(() => undefined);
    await navigateReady(cdp, base + urlPath, { settle: 900 });
    const r = await cdp.evaluate(PROBE_EXPR);
    console.log(`=== ${urlPath} @${width}  doc ${r.doc.sw}/${r.doc.cw}`);
    console.log('geometry', JSON.stringify(r.geometry));
    for (const o of r.internal) console.log('  internal', o.ox, `${o.sw}/${o.cw}`, '|', o.sel, '|', o.txt);
    if (!r.internal.length) console.log('  (no internal overflow)');
  } finally {
    await closeBrowser(env);
  }
}

main().catch((e) => {
  console.error('PROBE FAILED', e.message);
  process.exitCode = 1;
});
