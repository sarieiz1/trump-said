// Records shots of the real game, frame by frame, for the promo videos. The game is not modified:
// the page clock is stepped by us, and the script drags the man with the mouse like a player.
// usage: node tools/promo/capture.cjs <outDir> [shotId ...]     (needs Playwright)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const FPS = 30;
const out = process.argv[2];
const only = process.argv.slice(3);
// The square video shows the game in a phone frame, the vertical one full width under a caption band.
const FORMATS = { sq: { width: 432, height: 768 }, v: { width: 432, height: 648 } };

// press/release are frame numbers; `to` is a zone to go out to, or a spot in the shelter.
const SHOTS = [
  { id: 'attack', place: 0, zone: 'left', cat: 'shelter', text: 'המטוסים כבר באוויר', to: 'chair', press: 14, release: 34, n: 120, score: 3 },
  { id: 'deal', place: 0, from: 'shelter', cat: 'outside', text: 'זו תהיה עסקת המאה!', to: 'middle', press: 20, release: 40, n: 130, score: 4 },
  { id: 'nap', place: 0, zone: 'right', cat: 'shelter', text: 'הם ניתקו לי את הטלפון. תוקפים!', to: 'mattress', press: 16, release: 36, n: 150, score: 9 },
  { id: 'travel', place: 0, travel: true, n: 75 },
  { id: 'work', place: 1, from: 'shelter', cat: 'outside', text: 'אחתום על ההסכם. יש לי עט יפה', to: 'middle', press: 14, release: 34, n: 110, score: 12 },
  { id: 'market', place: 2, from: 'shelter', cat: 'outside', text: 'ניתן להם עוד שבועיים', to: 'middle', press: 14, release: 34, n: 110, score: 23 },
  { id: 'wedding', place: 3, from: 'shelter', cat: 'outside', text: 'השיחות מתקדמות מצוין!', to: 'left', press: 14, release: 34, n: 120, score: 34 },
  { id: 'vacation', place: 4, from: 'shelter', cat: 'outside', text: 'לא תוקפים. מדברים!', to: 'left', press: 14, release: 34, n: 130, score: 41 },
  { id: 'vrun', place: 4, zone: 'left', cat: 'shelter', text: 'הלילה יהיה רועש. מאוד רועש', to: 'chair', press: 10, release: 30, n: 90, score: 42 },
  // the calm cut: time to read the announcement before the finger moves, and a slower drag
  { id: 'c-attack', place: 0, zone: 'left', cat: 'shelter', text: 'המטוסים כבר באוויר', to: 'chair', press: 48, release: 78, n: 152, score: 3 },
  { id: 'c-deal', place: 0, from: 'shelter', cat: 'outside', text: 'זו תהיה עסקת המאה!', to: 'middle', press: 50, release: 80, n: 176, score: 4 },
  { id: 'c-nap', place: 0, zone: 'right', cat: 'shelter', text: 'הם ניתקו לי את הטלפון. תוקפים!', to: 'mattress', press: 44, release: 74, n: 182, score: 9 },
  { id: 'c-wedding', place: 3, from: 'shelter', cat: 'outside', text: 'השיחות מתקדמות מצוין!', to: 'left', press: 34, release: 60, n: 104, score: 34 },
  { id: 'c-vacation', place: 4, from: 'shelter', cat: 'outside', text: 'לא תוקפים. מדברים!', to: 'left', press: 34, release: 60, n: 104, score: 41 },
  { id: 'oops', place: 0, zone: 'right', cat: 'shelter', text: 'קודם תוקפים, אחר כך מצייצים', n: 95, judge: 36, score: 7 },
];

const HAND = `<svg width="74" height="88" viewBox="0 0 74 88"><path d="M22 6c4.5 0 8 3.5 8 8v24l3-1c3-.8 6 .6 7.2 3.2 3.2-1.8 7.4-.6 8.8 2.8 3.4-1.6 7.6 0 8.8 3.6 5-1.4 9.2 2 9.2 7.4v8c0 14-9 22-23 22h-6c-8 0-13-3-18-10L6 56c-2.6-3.8-1.8-8.4 1.6-10.6 3-2 6.4-1.2 8.6 1.4l-2 -3V14c0-4.5 3.3-8 7.800-8z" fill="#fff" stroke="#1b2150" stroke-width="4.5" stroke-linejoin="round"/></svg>`;

async function shoot(browser, base, fmt, shot) {
  const dir = path.join(out, fmt, shot.id);
  fs.mkdirSync(dir, { recursive: true });
  const vp = FORMATS[fmt];
  const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 2.5 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: 0 });
  await page.goto(`${base}?test&seed=7`);
  await page.clock.pauseAt(60000); // from here on time moves only when we say so
  await page.click('[data-start=regular]');
  await page.waitForFunction(() => window.__game?.game, null, { polling: 100 }).catch(async () => { await page.clock.runFor(500); });
  await page.evaluate(async () => {
    const { assets } = window.__game;
    await Promise.all(['home', 'work', 'market', 'wedding', 'vacation'].map((p) => assets.place(p, false)));
    await document.fonts.ready;
  });
  const run = async (ms) => { for (let t = 0; t < ms; t += 100) { await page.clock.runFor(100); await page.evaluate(() => Promise.resolve()); } };
  await run(400);
  // hold the game quiet until the shot starts
  await page.evaluate((s) => { const g = window.__game.game; g.length = 1e9; g.score = (s.score ?? 1) - 1; document.querySelector('#score').textContent = g.score; }, shot);

  if (shot.place && !shot.travel) { // arrive the way a player does: through the curtain
    await page.evaluate((s) => { const g = window.__game.game; g.placeIndex = s.place - 1; g.placeScore = 10; g.phase = 'result'; g.t = 0; g.length = 0; }, shot);
    await run(3200);
    await page.evaluate(() => { window.__game.game.length = 1e9; });
  }
  await page.evaluate((s) => {
    const { game, actor, stage } = window.__game;
    actor.enter(game.place, stage.map, stage.view, s.from === 'shelter' ? 'shelter' : 'outside', s.zone ?? null);
    game.deck = { draw: () => ({ text: s.text, category: s.cat }) };
  }, shot);
  await run(shot.travel ? 300 : 1400);

  await page.evaluate((hand) => {
    const el = document.createElement('div');
    el.id = 'promo-hand';
    el.innerHTML = `<i></i>${hand}`;
    el.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;opacity:0;width:0;height:0';
    el.querySelector('svg').style.cssText = 'position:absolute;left:-22px;top:-6px;filter:drop-shadow(0 6px 6px rgba(10,10,40,.4))';
    el.querySelector('i').style.cssText = 'position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:5px solid #ffd34d;box-sizing:border-box;opacity:0';
    document.body.append(el);
    window.__events = [];
    const a = window.__game.audio;
    const play = a.play.bind(a);
    const talk = a.talk.bind(a);
    a.play = (name) => { window.__events.push({ f: window.__f, name }); play(name); };
    a.talk = (ms) => { window.__events.push({ f: window.__f, name: 'talk', ms }); talk(ms); };
  }, HAND);

  // the next frame starts the announcement (or the trip to the next place)
  await page.evaluate((s) => {
    const g = window.__game.game;
    window.__f = 0;
    if (s.travel) { g.placeScore = 10; g.phase = 'result'; }
    g.t = 0;
    g.length = 0;
  }, shot);

  const frames = [];
  let pointer = null; // [x, y] of the finger
  let start = null;
  let goal = null;
  for (let f = 0; f < shot.n; f++) {
    await page.evaluate((f) => { window.__f = f; }, f);
    if (shot.press !== undefined) {
      if (f === shot.press - 9 || f === shot.press) {
        const man = await page.evaluate(() => {
          const { actor, stage } = window.__game;
          const { ox, oy, scale } = stage.layout;
          const lie = actor.act?.lie && actor.state === 'act';
          return [ox + actor.x * scale, oy + (actor.y - (lie ? 0 : actor.map.hero * 0.5)) * scale];
        });
        start = man;
        if (f === shot.press) {
          pointer = man;
          await page.mouse.move(...man);
          await page.mouse.down();
          const g = await page.evaluate((to) => {
            const { actor, stage } = window.__game;
            if (!actor.held) return null;
            const { ox, oy, scale } = stage.layout;
            const map = stage.map;
            const spot = map.shelter[to] ?? map.zones.find((z) => z.id === to).at;
            const lift = map.shelter[to] && to !== 'mattress' ? map.hero * 0.06 : 0;
            return [ox + (spot[0] - actor.gx) * scale, oy + (spot[1] + lift - actor.gy) * scale];
          }, shot.to);
          if (!g) throw new Error(`${shot.id}: the man was not caught`);
          goal = g;
        }
      }
      if (f > shot.press && f <= shot.release) {
        const k = (f - shot.press) / (shot.release - shot.press);
        const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        pointer = [start[0] + (goal[0] - start[0]) * e - Math.sin(e * Math.PI) * 28, start[1] + (goal[1] - start[1]) * e - Math.sin(e * Math.PI) * 24];
        pointer[0] = Math.max(8, Math.min(vp.width - 8, pointer[0]));
        await page.mouse.move(...pointer);
        if (f === shot.release) await page.mouse.up();
      }
    }
    // judge shortly after the landing instead of waiting out the whole window
    const judgeAt = shot.judge ?? (shot.release !== undefined ? shot.release + 26 : null);
    if (f === judgeAt) await page.evaluate(() => { const g = window.__game.game; if (g.phase === 'window') g.length = g.t; });
    await page.clock.runFor(f % 3 === 2 ? 34 : 33);
    const info = await page.evaluate(({ f, shot, pointer, start }) => {
      const { game, actor, stage } = window.__game;
      if (game.phase === 'wait' && f > 2) game.length = 1e9;
      const hand = document.getElementById('promo-hand');
      if (shot.press !== undefined) {
        const down = f >= shot.press && f <= shot.release;
        let p = down ? pointer : null;
        let o = down ? 1 : 0;
        if (f >= shot.press - 9 && f < shot.press) { // the finger flies in
          const k = (f - (shot.press - 9)) / 9;
          const e = 1 - (1 - k) ** 3;
          p = [start[0] + 110 * (1 - e), start[1] + 150 * (1 - e)];
          o = Math.min(1, k * 2);
        }
        if (f > shot.release && f < shot.release + 9) { p = pointer; o = 1 - (f - shot.release) / 9; }
        hand.style.opacity = o;
        if (p) hand.style.transform = `translate(${p[0]}px,${p[1]}px) scale(${down ? 0.9 : 1})`;
        const ring = hand.querySelector('i');
        const r = f - shot.press;
        ring.style.opacity = r >= 0 && down ? (r < 10 ? 1 - r / 14 : 0.3) : 0;
        ring.style.transform = `scale(${r >= 0 && r < 10 ? 0.6 + r / 10 : 1})`;
      }
      // CSS animations run on the real clock, so step them by hand too
      for (const a of document.getAnimations()) {
        if (a.__seen) a.currentTime = Number(a.currentTime) + 1000 / 30;
        else { a.pause(); a.currentTime = 1000 / 30; a.__seen = true; }
      }
      const { ox, oy, scale } = stage.layout;
      return {
        x: ox + actor.x * scale, y: oy + (actor.y - actor.map.hero * 0.5) * scale, h: actor.map.hero * scale,
        state: actor.state, act: actor.actId, phase: game.phase, place: game.place,
      };
    }, { f, shot, pointer, start });
    frames.push(info);
    await page.screenshot({ path: path.join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 93 });
  }
  const events = await page.evaluate(() => window.__events);
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ ...shot, vp, frames, events }));
  await context.close();
  if (errors.length) throw new Error(`${fmt}/${shot.id}: ${errors.join('; ')}`);
  console.log(fmt, shot.id, 'ok', frames.at(-1).place, frames.at(-1).act, frames.at(-1).state);
}

(async () => {
  const { serve } = await import('../serve.js');
  const server = await serve(0);
  const browser = await chromium.launch();
  const jobs = SHOTS.filter((s) => !only.length || only.includes(s.id)).flatMap((s) => Object.keys(FORMATS).map((f) => [f, s]));
  let failed = false;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j; (j = jobs.shift()); ) {
      try { await shoot(browser, `http://localhost:${server.address().port}/`, ...j); }
      catch (e) { failed = true; console.log('FAIL', j[0], j[1].id, e.message.slice(0, 400)); }
    }
  }));
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
