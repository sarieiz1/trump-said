// Real screenshots of the running game. usage: node tests/e2e/shots.js outDir [place] [device ...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { DEVICES } from './devices.js';
import { serve } from '../../tools/serve.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const [out = 'shots', place = 'home', ...names] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await serve(0);
const url = `http://localhost:${server.address().port}/?test&seed=3`;
const browser = await chromium.launch();
await Promise.all((names.length ? names : Object.keys(DEVICES)).map(async (name) => {
  const page = await browser.newPage(DEVICES[name]);
  page.on('pageerror', (e) => console.log(name, 'ERROR', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log(name, m.text()));
  page.on('requestfailed', (r) => console.log(name, 'failed', r.url()));
  await page.goto(url);
  await page.waitForTimeout(700);
  const shot = (n) => page.screenshot({ path: `${out}/${place}-${name}-${n}.png` });
  if (place === 'home') await shot('title');
  await page.evaluate((p) => {
    if (p !== 'home') import('/src/config.js').then((m) => { while (m.PLACES[0] !== p) m.PLACES.push(m.PLACES.shift()); });
  }, place);
  await page.waitForTimeout(100);
  await page.click(`[data-start="${name === 'small' || name === 'tablet' ? 'kids' : 'regular'}"]`);
  await page.waitForFunction(() => window.__game.game?.phase === 'window');
  await page.waitForTimeout(500);
  await shot('out');
  const at = () => page.evaluate(() => { const { actor: a, stage: s } = window.__game; const L = s.layout; const c = (x, y) => [L.ox + x * L.scale, L.oy + y * L.scale];
    return { man: c(a.x, a.y - (a.act?.lie ? 0 : a.map.hero * 0.5)), to: c((s.view.x0 + s.view.x1) / 2, (a.map.floor[1][1] + s.view.y1) / 2 - a.map.hero * 0.45) }; });
  const p = await at();
  await page.mouse.move(...p.man);
  await page.mouse.down();
  await page.mouse.move((p.man[0] + p.to[0]) / 2, (p.man[1] + p.to[1]) / 2, { steps: 6 });
  await page.waitForTimeout(60);
  await shot('drag');
  await page.mouse.move(...p.to, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  await shot('in');
  await page.close();
}));
await browser.close();
server.close();
