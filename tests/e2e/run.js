// Browser tests on the real game. usage: npm run e2e   (needs Playwright with Chromium)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from '../../tools/serve.js';
import { DEVICES } from './devices.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const [only, devices = 'phone,side,desktop'] = process.argv.slice(2);
// BASE=https://... runs the same tests against the published game
const server = process.env.BASE ? null : await serve(0);
const base = process.env.BASE ?? `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
let failed = 0;

async function open(device, { query = '', init } = {}) {
  const context = await browser.newContext({ ...DEVICES[device], permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()));
  if (init) await page.addInitScript(init);
  await page.goto(`${base}?test&seed=4${query}`);
  return page;
}
const start = async (page, mode = 'regular') => {
  await page.click(`[data-start="${mode}"]`);
  await page.waitForFunction(() => window.__game.game);
};
const phase = (page, p) => page.waitForFunction((p) => window.__game.game.phase === p, p, { timeout: 15000 });
const state = (page) => page.evaluate(() => {
  const { game: g, actor: a, stage: s, paused } = window.__game;
  const L = s.layout;
  const c = (x, y) => [L.ox + x * L.scale, L.oy + y * L.scale];
  const v = s.view;
  const mid = (v.x0 + v.x1) / 2;
  return {
    phase: g.phase, t: g.t, score: g.score, sanity: g.sanity, cat: g.current?.category, round: g.round, place: g.place, paused,
    inShelter: a.inShelter, held: a.held, state: a.state, side: a.side, zone: a.zone?.id,
    man: c(a.x, a.y - (a.act?.lie && a.state === 'act' ? 0 : a.map.hero * 0.45)),
    shelter: c(mid, (a.map.floor[1][1] + v.y1) / 2), outside: c(...a.map.zones[1].at), chars: a.map.hero * L.scale,
    w: innerWidth, h: innerHeight, card: L.card,
  };
});
/** Drags with real touch events on phones and the mouse on computers. */
async function drag(page, from, to, { hold = false, steps = 6 } = {}) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const at = (k) => [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
  if (!touch) {
    await page.mouse.move(...from);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) await page.mouse.move(...at(i / steps));
    if (!hold) await page.mouse.up();
    return () => page.mouse.up();
  }
  const cdp = await page.context().newCDPSession(page);
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await send('touchStart', from);
  for (let i = 1; i <= steps; i++) await send('touchMove', at(i / steps));
  if (!hold) await send('touchEnd');
  return () => send('touchEnd');
}
const toSide = async (page, shelter) => {
  const s = await state(page);
  if (s.inShelter === shelter && !s.held) return;
  const h = s.chars * 0.45;
  const goal = shelter ? s.shelter : s.outside;
  await drag(page, s.man, [goal[0], goal[1] - h]);
};

const tests = {
  async 'full round: drag in, score, drag out'(device) {
    const page = await open(device);
    await start(page);
    for (let i = 0; i < 4; i++) {
      await phase(page, 'window');
      const s = await state(page);
      await toSide(page, s.cat === 'shelter');
      await phase(page, 'result');
      assert.equal((await state(page)).score, i + 1);
      await page.waitForFunction(() => window.__game.game.phase !== 'result');
    }
    assert.equal((await state(page)).sanity, 3);
    assert.deepEqual(page.problems, []);
    return page;
  },
  async 'can be corrected before the end; still held at the end counts by position'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    let s = await state(page);
    const right = s.cat === 'shelter';
    await toSide(page, !right);
    await page.waitForTimeout(700);
    s = await state(page);
    assert.equal(s.inShelter, !right);
    const goal = right ? s.shelter : s.outside;
    const release = await drag(page, s.man, [goal[0], goal[1] - s.chars * 0.45], { hold: true });
    await phase(page, 'result');
    s = await state(page);
    assert.equal(s.held, true);
    assert.equal(s.score, 1);
    await release();
    assert.equal((await state(page)).held, false);
    return page;
  },
  async 'release far outside the play area keeps him on screen'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    const s = await state(page);
    await drag(page, s.man, [s.w - 1, s.h - 1]);
    await page.waitForTimeout(900);
    const e = await state(page);
    assert.equal(e.inShelter, true);
    assert.ok(e.man[0] > s.card.x && e.man[0] < s.card.x + s.card.w && e.man[1] < s.h);
    await drag(page, e.man, [2, 2]);
    await page.waitForTimeout(900);
    const o = await state(page);
    assert.equal(o.inShelter, false);
    assert.ok(o.man[0] > s.card.x && o.man[1] > s.card.y);
    return page;
  },
  async 'every drop point agrees with the drawn line, and walking never crosses it'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    const bad = await page.evaluate(async () => {
      const { inShelter } = await import(document.baseURI.split('?')[0] + 'src/core/geometry.js');
      const { PLACES } = await import(document.baseURI.split('?')[0] + 'src/config.js');
      const { SPRITES } = await import(document.baseURI.split('?')[0] + 'src/data/scenes.js');
      const { actor: a, stage: s, assets } = window.__game;
      window.__game.game.update = () => {}; // rules stand still, only the man moves
      const bad = [];
      for (const place of PLACES.filter((p) => SPRITES[p])) {
        await assets.place(place, s.wide);
        s.resize(place);
        for (let i = 0; i < 150; i++) {
          a.enter(place, s.map, s.view);
          a.grab(a.x, a.y - 100);
          a.drag(s.view.x0 + Math.random() * (s.view.x1 - s.view.x0), s.view.y0 + Math.random() * (s.view.y1 - s.view.y0) - 100);
          const want = a.inShelter;
          a.drop();
          a.stroll = 0;
          for (let t = 0; t < 14000; t += 33) {
            a.update(33);
            if (a.state === 'act' && t % 990 === 0) a.stroll = 0;
            const lie = a.act?.lie && a.state === 'act';
            if (a.inShelter !== want) bad.push([place, 'side', t]);
            if (['act', 'walk', 'idle'].includes(a.state) && !lie && inShelter(s.map, a.x, a.y) !== want) bad.push([place, a.state, Math.round(a.x), Math.round(a.y)]);
          }
        }
      }
      return bad.slice(0, 5);
    });
    assert.deepEqual(bad, []);
    return page;
  },
  async 'pause stops the clock, hides nothing unfair, and drops the man'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    const s = await state(page);
    const release = await drag(page, s.man, s.shelter, { hold: true });
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const a = await state(page);
    assert.equal(a.paused, true);
    assert.equal(a.held, false);
    await page.waitForTimeout(1500);
    const b = await state(page);
    assert.equal(b.t, a.t);
    await release(); // the finger or button lifts while the game is paused
    await page.click('#btn-resume');
    await page.waitForFunction((t) => window.__game.game.t > t, a.t);
    const c = await state(page);
    assert.ok(c.t < a.t + 700, `${a.t} -> ${c.t}`);
    return page;
  },
  async 'rotation keeps the side and pauses; small resize does not'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    await toSide(page, true);
    await page.waitForTimeout(800);
    const v = page.viewportSize();
    await page.setViewportSize({ width: v.width, height: v.height - 50 });
    await page.waitForTimeout(150);
    assert.equal((await state(page)).paused, false);
    await page.setViewportSize({ width: v.height, height: v.width });
    await page.waitForTimeout(500);
    const s = await state(page);
    assert.equal(s.paused, true);
    assert.equal(s.inShelter, true);
    await page.click('#btn-resume');
    await page.waitForTimeout(300);
    assert.deepEqual(page.problems, []);
    return page;
  },
  async 'three mistakes: ending, record per mode, share fallback, another round'(device) {
    const page = await open(device, { init: () => { delete Navigator.prototype.share; } });
    await start(page);
    for (let i = 0; i < 4; i++) {
      await phase(page, 'window');
      const s = await state(page);
      await toSide(page, (s.cat === 'shelter') === (i === 0));
      await phase(page, 'result');
      if (i < 3) await page.waitForFunction(() => window.__game.game.phase !== 'result');
    }
    await page.waitForSelector('#screen-over:not([hidden])');
    assert.equal(await page.textContent('#final'), '1');
    assert.match(await page.textContent('#best'), /שיא/);
    assert.ok((await page.textContent('#ending')).length > 10);
    await page.click('#btn-share');
    await page.waitForFunction(() => document.querySelector('#btn-share').textContent.includes('הועתק'));
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(clip, 'הצלחתי להבין הכרזה אחת של טראמפ!\nוגם זה לא היה קל... 😂\nנראה אתכם מצליחים יותר!\n\nhttps://sarieiz1.github.io/trump-said/');
    // the phone's own share sheet gets the same message, once, with one link
    await page.evaluate(() => { navigator.share = async (d) => { window.shared = d; }; window.__game.game.score = 7; });
    await page.click('#btn-share');
    const shared = await page.evaluate(() => window.shared);
    assert.equal(shared.url, undefined);
    assert.equal(shared.text, clip.replace('הכרזה אחת', '7 הכרזות'));
    assert.deepEqual(await page.evaluate(() => [localStorage['trump-said:best:regular'], localStorage['trump-said:best:kids'] ?? null]), ['1', null]);
    const fits = await page.evaluate(() => { const r = document.querySelector('.over').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    assert.ok(fits, 'the ending card must fit the screen');
    await page.screenshot({ path: `${process.env.SHOTS ?? '/tmp'}/over-${device}.png` });
    await page.click('#btn-again');
    await phase(page, 'window');
    assert.equal((await state(page)).score, 0);
    return page;
  },
  async 'visit counter: right numbers when reachable, harmless when blocked'(device) {
    // The published address, answered by the files under test. No request reaches the real counter.
    const site = 'https://sarieiz1.github.io/trump-said/';
    for (const blocked of [false, true]) {
      const context = await browser.newContext(DEVICES[device]);
      const hits = [];
      await context.route('https://trump-said.goatcounter.com/**', (r) => {
        hits.push(Object.fromEntries(new URL(r.request().url()).searchParams));
        return blocked ? r.abort() : r.fulfill({ status: 200, body: '' });
      });
      await context.route(`${site}**`, async (r) => r.fulfill({ response: await r.fetch({ url: r.request().url().replace(site, base) }) }));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
        navigator.share = async () => {};
      });
      await page.goto(`${site}?test&seed=4`);
      await start(page, 'kids');
      await page.evaluate(() => { window.__game.game.sanity = 1; window.__game.game.score = 12; });
      await phase(page, 'window');
      await toSide(page, (await state(page)).cat !== 'shelter');
      await page.waitForSelector('#screen-over:not([hidden])', { timeout: 15000 });
      await page.click('#btn-share');
      await page.click('#btn-again');
      await phase(page, 'window');
      assert.deepEqual(hits.map((h) => h.p), ['/', 'start-kids', 'end-kids-10-19', 'share', 'start-kids']);
      assert.deepEqual(hits.map((h) => h.e), [undefined, 'true', 'true', 'true', 'true']);
      assert.deepEqual(errors, []);
      if (blocked) return page;
      await context.close();
    }
  },
  async 'modes: hint only for children, neutral regular game'(device) {
    const page = await open(device);
    await start(page, 'kids');
    for (let i = 0; i < 2; i++) {
      await phase(page, 'window');
      const s = await state(page);
      const hint = await page.evaluate(() => { const e = document.querySelector('#hint'); return [e.hidden, e.textContent, e.className]; });
      assert.deepEqual(hint, s.cat === 'shelter' ? [false, 'לממ"ד!', 'shelter'] : [false, 'החוצה!', 'outside']);
      await phase(page, 'result');
      await page.waitForFunction(() => window.__game.game.phase !== 'result');
    }
    await page.click('#btn-pause');
    await page.click('#btn-quit');
    await start(page, 'regular');
    const looks = {};
    for (let i = 0; i < 5; i++) {
      await phase(page, 'window');
      const s = await state(page);
      const look = await page.evaluate(() => { const b = document.querySelector('#bubble'); const st = getComputedStyle(document.querySelector('#say')); return [b.className, document.querySelector('#hint').hidden, st.color, getComputedStyle(b).backgroundColor, document.querySelector('#hud').className].join('|'); });
      (looks[s.cat] ??= new Set()).add(look);
      await toSide(page, s.cat === 'shelter');
      await phase(page, 'result');
      await page.waitForFunction(() => window.__game.game.phase !== 'result');
    }
    const all = new Set(Object.values(looks).flatMap((x) => [...x]));
    assert.equal(all.size, 1, [...all].join('\n'));
    return page;
  },
  async 'every sentence fits its bubble'(device) {
    const page = await open(device);
    await start(page, 'kids');
    await phase(page, 'window');
    const bad = await page.evaluate(async () => {
      const { ANNOUNCEMENTS } = await import(document.baseURI.split('?')[0] + 'src/announcements.js');
      const { Hud } = await import(document.baseURI.split('?')[0] + 'src/ui/hud.js');
      const hud = new Hud();
      hud.layout(window.__game.stage.layout);
      const bad = [];
      for (const [cat, list] of Object.entries(ANNOUNCEMENTS)) for (const text of list) for (const kids of [true, false]) {
        hud.announce(text, cat, kids);
        const size = parseFloat(getComputedStyle(document.querySelector('#say')).fontSize);
        const parts = [...document.querySelectorAll('#say, #hint')].filter((e) => !e.hidden);
        const tall = parts.reduce((s, e) => s + e.offsetHeight, 0) + 32 > document.querySelector('#bubble').clientHeight;
        const wide = parts.some((e) => e.scrollWidth > document.querySelector('#bubble').clientWidth - 20);
        if (tall || wide || size < 17) bad.push([text, kids, size, tall, wide]);
      }
      return bad;
    });
    assert.deepEqual(bad, []);
    return page;
  },
  async 'place change: score and sanity stay, clock waits, next pictures arrive'(device) {
    const page = await open(device);
    await start(page);
    const n = await page.evaluate(async () => { const { SPRITES } = await import(document.baseURI.split('?')[0] + 'src/data/scenes.js'); return Object.keys(SPRITES).length; });
    for (let i = 1; i < n; i++) {
      await page.evaluate(() => { const g = window.__game.game; g.placeScore = 9; });
      await phase(page, 'window');
      const s = await state(page);
      await toSide(page, s.cat === 'shelter');
      await phase(page, 'travel');
      const seen = await page.isVisible('#screen-travel');
      assert.ok(seen);
      await phase(page, 'window');
      const e = await state(page);
      assert.equal(e.inShelter, false);
      assert.equal(e.score, i);
      assert.equal(e.sanity, 3);
      assert.notEqual(e.place, s.place);
      assert.equal(await page.isVisible('#screen-travel'), false);
    }
    assert.deepEqual(page.problems, []);
    return page;
  },
  async 'leaving the app between places never traps the player'(device) {
    const page = await open(device);
    await start(page);
    await page.evaluate(() => { window.__game.game.placeScore = 9; });
    await phase(page, 'window');
    await toSide(page, (await state(page)).cat === 'shelter');
    await phase(page, 'travel');
    await page.keyboard.press('Escape');
    assert.equal((await state(page)).paused, true);
    await page.waitForTimeout(700);
    await page.click('#btn-resume');
    await phase(page, 'window');
    assert.equal((await state(page)).place, 'work');
    await page.evaluate(() => { window.__game.game.placeScore = 9; });
    await toSide(page, (await state(page)).cat === 'shelter');
    await phase(page, 'travel');
    await page.keyboard.press('Escape');
    await page.click('#btn-quit');
    await start(page);
    await phase(page, 'window');
    assert.equal((await state(page)).place, 'home');
    assert.equal(await page.isVisible('#screen-travel'), false);
    assert.deepEqual(page.problems, []);
    return page;
  },
  async 'sound: starts after a tap, mutes, stays muted'(device) {
    const page = await open(device);
    await start(page);
    await phase(page, 'window');
    assert.equal(await page.evaluate(() => window.__game.audio.ctx.state), 'running');
    await page.click('#btn-mute');
    await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => window.__game.audio.master.gain.value < 0.01));
    await page.reload();
    assert.equal(await page.evaluate(() => window.__game.audio.muted), true);
    return page;
  },
  async 'works without localStorage and without audio'(device) {
    const page = await open(device, { init: () => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
      delete window.AudioContext; delete window.webkitAudioContext;
    } });
    await start(page);
    await phase(page, 'result');
    assert.deepEqual(page.problems, []);
    return page;
  },
};

const jobs = Object.entries(tests).filter(([n]) => !only || only === 'all' || n.includes(only)).flatMap(([name, run]) => devices.split(',').map((device) => ({ name, run, device })));
const worker = async () => {
  for (let job; (job = jobs.shift()); ) {
    const label = `${job.device.padEnd(8)} ${job.name}`;
    try {
      const page = await job.run(job.device);
      await page.context().close();
      console.log('ok  ', label);
    } catch (e) {
      failed += 1;
      console.log('FAIL', label, '\n     ', e.message.split('\n').slice(0, 6).join('\n      '));
    }
  }
};
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
server?.close();
console.log(failed ? `${failed} failed` : 'all browser tests passed');
process.exit(failed ? 1 : 0);
