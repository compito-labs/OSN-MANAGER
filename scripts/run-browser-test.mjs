// Bundles each browser test and runs it in a FRESH headless Chromium context (real IndexedDB).
// Needs devDependencies: esbuild, playwright (+ `npx playwright install chromium`).
import { build } from 'esbuild';
import { chromium } from 'playwright';

const entries = ['scripts/browser-integration.ts', 'scripts/browser-migration.ts'];
const browser = await chromium.launch();
let failed = 0;
let total = 0;
for (const entry of entries) {
  const out = await build({
    entryPoints: [entry], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022',
    alias: { 'node:assert/strict': './scripts/assert-shim.ts' },
  });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route('http://osn.test/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }));
  page.on('pageerror', (e) => console.error('pageerror:', e.message));
  await page.goto('http://osn.test/');
  await page.addScriptTag({ content: out.outputFiles[0].text });
  await page.waitForFunction(() => window.__done === true, null, { timeout: 60000 });
  const log = await page.evaluate(() => window.__result);
  await ctx.close();
  console.log(`\n# ${entry}\n${log.join('\n')}`);
  total += log.length;
  failed += log.filter((l) => l.startsWith('FAIL')).length;
}
await browser.close();
console.log(`\n${total - failed}/${total} browser steps passed`);
process.exit(failed ? 1 : 0);
