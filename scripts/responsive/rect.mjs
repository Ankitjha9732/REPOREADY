// Print rect + computed position/insets for a selector.
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const EXPR = (selector) => `(() => {
  const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
  return {
    clientW: document.documentElement.clientWidth,
    out: nodes.map((el, i) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 8).join('.') : '';
      return {
        id: i + ' ' + el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : ''),
        text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 40),
        rect: [r.left, r.right, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10),
        position: cs.position,
        inset: [cs.top, cs.right, cs.bottom, cs.left].join(' '),
        margin: [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].join(' '),
        radius: cs.borderRadius,
        z: cs.zIndex,
        display: cs.display,
      };
    }),
  };
})()`;

async function main() {
  const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
  const width = Number(process.argv[3] || 390);
  const urlPath = process.argv[4] || '/';
  const selector = process.argv[5] || 'header *';
  const env = await launch(9366, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, width, 844);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await navigateReady(cdp, base + urlPath, { settle: 1200 });
    const r = await cdp.evaluate(EXPR(selector));
    console.log('clientWidth=' + r.clientW + '  selector=' + selector);
    for (const o of r.out) {
      console.log(
        `  rect[l=${o.rect[0]} r=${o.rect[1]} t=${o.rect[2]} w=${o.rect[3]} h=${o.rect[4]}] pos=${o.position} inset=${o.inset} mar=${o.margin} z=${o.z} r=${o.radius} ${o.id}  "${o.text}"`
      );
    }
    if (!r.out.length) console.log('  (no matches)');
  } finally {
    await closeBrowser(env);
  }
}

main().catch((e) => {
  console.error('RECT FAILED', e.message);
  process.exitCode = 1;
});
