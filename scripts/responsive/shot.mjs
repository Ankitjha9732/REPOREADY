// Viewport screenshot at a given width/scroll (optionally with the menu open).
import { writeFileSync } from 'node:fs';
import { closeBrowser, installFixtures, launch, navigateReady, setViewport } from './cdp.mjs';

async function main() {
  const [base, widthArg, urlPath, scrollArg, out, openMenu] = process.argv.slice(2);
  const width = Number(widthArg || 390);
  const scrollY = Number(scrollArg || 0);
  const env = await launch(9368, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, width, 844);
    await navigateReady(cdp, base.replace(/\/+$/, '') + '/', { settle: 400, stable: false });
    await navigateReady(cdp, base.replace(/\/+$/, '') + urlPath, { settle: 1200 });
    if (scrollY) {
      await cdp.evaluate(`window.scrollTo(0, ${scrollY})`);
      await new Promise((r) => setTimeout(r, 600));
    }
    if (openMenu) {
      await cdp.evaluate(`document.querySelector('header button[aria-label="Open menu"]')?.click()`);
      await new Promise((r) => setTimeout(r, 800));
    }
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(out, Buffer.from(shot.data, 'base64'));
    console.log('wrote', out);
  } finally {
    await closeBrowser(env);
  }
}

main().catch((e) => {
  console.error('SHOT FAILED', e.message);
  process.exitCode = 1;
});
