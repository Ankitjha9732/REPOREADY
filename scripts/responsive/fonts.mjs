import { closeBrowser, installFixtures, launch, navigateReady, setViewport } from './cdp.mjs';

async function main() {
  const base = (process.argv[2] || 'http://localhost:5197').replace(/\/+$/, '');
  const env = await launch(9367, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, 1280, 720);
    await navigateReady(cdp, base + '/', { settle: 1200 });
    const r = await cdp.evaluate(`(() => {
      const body = getComputedStyle(document.body);
      const faces = document.fonts ? [...document.fonts].map(f => f.family + ':' + f.status) : [];
      const h1 = document.querySelector('h1');
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;font-size:16px;font-family:' + body.fontFamily;
      probe.textContent = 'TypeScript';
      document.body.appendChild(probe);
      const w = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        status: document.fonts && document.fonts.status,
        bodyFamily: body.fontFamily,
        h1Family: h1 ? getComputedStyle(h1).fontFamily : null,
        faces: faces.slice(0, 12),
        faceCount: faces.length,
        probeWidth: w,
        links: [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href).slice(0, 5),
      };
    })()`);
    console.log(JSON.stringify(r, null, 2));
  } finally {
    await closeBrowser(env);
  }
}
main().catch((e) => {
  console.error('FONTS FAILED', e.message);
  process.exitCode = 1;
});
