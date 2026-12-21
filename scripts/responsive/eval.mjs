// Generic CDP evaluator: node scripts/responsive/eval.mjs <base> <width> <path> <exprFile>
import fs from 'node:fs';
import {
  closeBrowser,
  installFixtures,
  launch,
  navigateReady,
  setViewport,
} from './cdp.mjs';

async function main() {
  const [baseArg, widthArg, urlPath, exprFile] = process.argv.slice(2);
  const base = (baseArg || 'http://localhost:5197').replace(/\/+$/, '');
  const env = await launch(9370, { hideScrollbars: true });
  const { cdp } = env;
  try {
    await installFixtures(cdp);
    await setViewport(cdp, Number(widthArg || 390), 844);
    await navigateReady(cdp, base + '/', { settle: 400, stable: false });
    await cdp.evaluate(`localStorage.setItem('repoready-theme','dark')`).catch(() => undefined);
    await navigateReady(cdp, base + (urlPath || '/'), { settle: 1000 });
    const expr = fs.readFileSync(exprFile, 'utf8');
    const out = await cdp.evaluate(expr, true);
    console.log(JSON.stringify(out, null, 2));
  } finally {
    await closeBrowser(env);
  }
}
main().catch((e) => {
  console.error('EVAL FAILED', e.message);
  process.exitCode = 1;
});
