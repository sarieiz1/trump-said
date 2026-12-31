// Contact sheet: the man at every routine spot and shelter activity of one place, in the running game.
// usage: node tests/e2e/sheet.js outDir place device
import { createRequire } from 'node:module';
import { serve } from '../../tools/serve.js';
import { DEVICES } from './devices.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, places, device] = process.argv.slice(2);
const server = await serve(0);
const browser = await chromium.launch();
await Promise.all(places.split(',').map(async (place) => {
  const page = await browser.newPage({ ...DEVICES[device], deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log(place, e.message));
  await page.goto(`http://localhost:${server.address().port}/?test&seed=4`);
  await page.click('[data-start="regular"]');
  await page.waitForFunction(() => window.__game.game);
  await page.evaluate(async (place) => {
    const { assets, stage, game } = window.__game;
    game.update = () => {};
    await assets.place(place, stage.wide);
    game.placeIndex = (await import('/src/config.js')).PLACES.indexOf(place);
    stage.resize(place);
  }, place);
  for (const [i, spot] of ['left', 'right', 'middle', 'back', 'nap', 'radio'].entries()) {
    await page.evaluate(([spot]) => {
      const { actor: a, stage: s } = window.__game;
      const room = spot === 'nap' || spot === 'radio';
      a.enter(window.__game.game.place, s.map, s.view, room ? 'shelter' : 'outside', spot);
      if (room) { // drop him for real
        a.grab(a.x, a.y - 100);
        const to = spot === 'nap' ? s.map.shelter.mattress : [s.map.size[0] * 0.55, s.map.floor[1][1] + 130];
        a.drag(to[0], to[1] - 100 + (spot === 'nap' ? 60 : 0));
        a.drop();
      }
    }, [spot]);
    await page.waitForTimeout(room(spot) ? 1500 : 350);
    await page.screenshot({ path: `${out}/s-${place}-${device}-${i}.png` });
  }
  await page.close();
}));
function room(s) { return s === 'nap' || s === 'radio'; }
await browser.close();
server.close();
