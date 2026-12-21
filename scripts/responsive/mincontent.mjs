// Find which descendant sets a container's min-content width (root-cause drill).
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const EXPR = `(() => {
  const measure = (el) => {
    const clone = el.cloneNode(true);
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;';
    host.style.width = 'min-content';
    host.appendChild(clone);
    document.body.appendChild(host);
    const w = host.getBoundingClientRect().width;
    const cw = clone.getBoundingClientRect().width;
    document.body.removeChild(host);
    return { min: Math.round(w * 10) / 10, clone: Math.round(cw * 10) / 10 };
  };
  const name = (el) => {
    const cls = typeof el.className === 'string' ? el.className.split(/\\s+/).slice(0, 5).join('.') : '';
    return (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '')).slice(0, 100);
  };
  const report = [];
  const walk = (el, depth) => {
    if (depth > 7) return;
    for (const child of el.children) {
      const m = measure(child);
      report.push({ depth, sel: name(child), min: m.min, txt: (child.textContent || '').trim().replace(/\\s+/g,' ').slice(0, 40) });
      if (m.min > 180) walk(child, depth + 1);
    }
  };
  const grid = document.querySelector('main div.grid');
  if (grid) walk(grid, 0);
  const card = document.querySelector('main a.group');
  return { gridMin: grid ? measure(grid) : null, cardMin: card ? measure(card) : null, report };
})()`;

async function main() {
  const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
  const width = Number(process.argv[3] || 320);
  const env = await launch(9364, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, width, 800);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await navigateReady(cdp, base + '/repositories', { settle: 900 });
    const r = await cdp.evaluate(EXPR);
    console.log('grid min-content', JSON.stringify(r.gridMin), 'card min-content', JSON.stringify(r.cardMin));
    for (const row of r.report) {
      if (row.min > 150) console.log(' '.repeat(row.depth * 2), row.min, '|', row.sel, '|', row.txt);
    }
  } finally {
    await closeBrowser(env);
  }
}

main().catch((e) => {
  console.error('MINCONTENT FAILED', e.message);
  process.exitCode = 1;
});
