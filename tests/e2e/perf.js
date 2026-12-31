// Script time per frame and download size on a slowed-down phone. usage: node tests/e2e/perf.js
import { createRequire } from 'node:module';
import { serve } from '../../tools/serve.js';
import { DEVICES } from './devices.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve(0);
const browser = await chromium.launch();
const page = await browser.newPage(DEVICES.phone);
const kb = () => page.evaluate(() => Math.round(performance.getEntriesByType('resource').reduce((s, r) => s + r.encodedBodySize, 0) / 1024));
await page.goto(`http://localhost:${server.address().port}/?test`);
await page.waitForTimeout(800);
console.log('title + first place downloaded, KB:', await kb());
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.click('[data-start="regular"]');
await page.waitForFunction(() => window.__game.game);
for (const place of ['home', 'wedding']) {
  const r = await page.evaluate(async (place) => {
    const { stage, actor, effects, assets, game } = window.__game;
    game.update = () => {};
    await assets.place(place, stage.wide);
    stage.resize(place);
    actor.enter(place, stage.map, stage.view);
    const orig = stage.draw.bind(stage);
    const ms = [];
    stage.draw = (o) => { const t = performance.now(); orig(o); ms.push(performance.now() - t); };
    await new Promise((r) => setTimeout(r, 2500));
    stage.draw = orig;
    ms.sort((a, b) => a - b);
    return { frames: ms.length, median: ms[ms.length >> 1].toFixed(2), p95: ms[Math.floor(ms.length * 0.95)].toFixed(2) };
  }, place);
  console.log(place, 'draw ms at 4x slower CPU', r);
}
console.log('after two places, KB:', await kb());
await browser.close();
server.close();
