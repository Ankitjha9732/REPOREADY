// Walk the ancestor chain of a selector and print each layer's box model.
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

const EXPR = (selector) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return null;
  const out = [];
  let node = el;
  while (node && node !== document.documentElement) {
    const cs = getComputedStyle(node);
    const r = node.getBoundingClientRect();
    const cls = typeof node.className === 'string' ? node.className.split(/\\s+/).slice(0, 6).join('.') : '';
    out.push({
      node: node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (cls ? '.' + cls : ''),
      w: Math.round(r.width * 10) / 10,
      left: Math.round(r.left * 10) / 10,
      pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(' '),
      mar: [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].join(' '),
      border: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].join(' '),
      maxW: cs.maxWidth,
      txt: (node.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 34),
    });
    node = node.parentElement;
  }
  return { clientW: document.documentElement.clientWidth, chain: out };
})()`;

async function main() {
  const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
  const width = Number(process.argv[3] || 515);
  const urlPath = process.argv[4] || '/repository/r1/defend';
  const selector = process.argv[5] || 'main h2';
  const env = await launch(9365, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, width, 900);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await navigateReady(cdp, base + urlPath, { settle: 1200 });
    const r = await cdp.evaluate(EXPR(selector));
    if (!r) {
      console.log('selector not found:', selector);
      return;
    }
    console.log(`clientWidth=${r.clientW}  selector=${selector}`);
    let used = 0;
    for (const layer of r.chain) {
      const p = layer.pad.split(' ');
      const m = layer.mar.split(' ');
      const perSide = parseFloat(p[1]) + parseFloat(p[3]) + parseFloat(m[1]) + parseFloat(m[3]);
      used += perSide;
      console.log(
        `  w=${String(layer.w).padStart(6)} left=${String(layer.left).padStart(5)}  +${String(perSide).padStart(3)}px (pad L/R ${p[3]}/${p[1]}, mar L/R ${m[3]}/${m[1]})  ${layer.node.slice(0, 95)}`
      );
    }
    console.log(`  total horizontal consumed from viewport = ${used}px; last layer width = ${r.chain[r.chain.length - 1]?.w}`);
  } finally {
    await closeBrowser(env);
  }
}

main().catch((e) => {
  console.error('CHAIN FAILED', e.message);
  process.exitCode = 1;
});
