import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANNOUNCEMENTS } from '../../src/announcements.js';
import { MODES, PLACES, RULES, TIMING, windowFor } from '../../src/config.js';
import { createDeck } from '../../src/core/deck.js';
import { Game } from '../../src/core/game.js';
import { createRng } from '../../src/core/rng.js';

function start(mode = 'regular', seed = 1) {
  const log = [];
  const game = new Game(mode, { rng: createRng(seed), on: (type, e) => log.push({ type, ...e }) });
  return { game, log };
}
const until = (game, phase, inside = false) => {
  for (let i = 0; i < 100000 && game.phase !== phase; i++) game.update(10, inside);
  assert.equal(game.phase, phase);
};
const answer = (game, ok) => {
  until(game, 'window');
  const right = game.current.category === 'shelter';
  until(game, 'result', ok ? right : !right);
};

test('only the position at the end of the window counts', () => {
  const { game } = start();
  until(game, 'window');
  const right = game.current.category === 'shelter';
  while (game.length - game.t > 10) game.update(10, !right);
  game.update(20, right);
  assert.equal(game.score, 1);
  assert.equal(game.sanity, 3);
});

test('the clock does not run before the text is readable', () => {
  const { game } = start();
  until(game, 'enter');
  assert.equal(game.timeLeft, 1);
  game.update(TIMING.bubbleIn - 1, false);
  assert.equal(game.phase, 'enter');
});

test('one long frame can never skip a whole response window', () => {
  const { game } = start();
  until(game, 'enter');
  game.update(60000, false);
  assert.equal(game.phase, 'window');
  assert.equal(game.t, 0);
});

test('three mistakes end the regular game, without recovery', () => {
  const { game, log } = start();
  answer(game, false);
  for (let i = 0; i < 12; i++) answer(game, true);
  assert.equal(game.sanity, 2);
  answer(game, false);
  answer(game, false);
  until(game, 'over');
  assert.equal(log.at(-1).type, 'over');
  assert.equal(log.at(-1).score, 12);
});

test('kids get a third of sanity back after ten in a row, never above the maximum', () => {
  const { game } = start('kids');
  for (let i = 0; i < 10; i++) answer(game, true);
  assert.equal(game.sanity, RULES.sanity);
  answer(game, false);
  for (let i = 0; i < 10; i++) answer(game, true);
  assert.equal(game.sanity, RULES.sanity);
});

test('places change every ten successes and keep score and sanity', () => {
  const { game, log } = start();
  answer(game, false);
  for (let i = 0; i < 50; i++) answer(game, true);
  until(game, 'wait');
  const order = log.filter((e) => e.type === 'travel').map((e) => e.place);
  assert.deepEqual(order, [...PLACES.slice(1), PLACES[0]]);
  assert.equal(game.cycle, 1);
  assert.equal(game.score, 50);
  assert.equal(game.sanity, 2);
});

test('categories are an even coin toss with long streaks allowed', () => {
  const deck = createDeck(createRng(5), RULES.recentMemory);
  const draws = Array.from({ length: 20000 }, () => deck.draw());
  const share = draws.filter((d) => d.category === 'shelter').length / draws.length;
  assert.ok(Math.abs(share - 0.5) < 0.015, String(share));
  let same = 0, longest = 0, run = 0;
  draws.forEach((d, i) => {
    const repeat = i && d.category === draws[i - 1].category;
    same += repeat ? 1 : 0;
    run = repeat ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  assert.ok(Math.abs(same / draws.length - 0.5) < 0.015);
  assert.ok(longest >= 8);
});

test('a sentence does not come back soon', () => {
  const deck = createDeck(createRng(9), RULES.recentMemory);
  const last = new Map();
  for (let i = 0; i < 5000; i++) {
    const { text } = deck.draw();
    if (last.has(text)) assert.ok(i - last.get(text) > RULES.recentMemory);
    last.set(text, i);
  }
});

test('announcements are short, unique and in one category only', () => {
  const all = [...ANNOUNCEMENTS.shelter, ...ANNOUNCEMENTS.outside];
  assert.ok(ANNOUNCEMENTS.shelter.length >= 40 && ANNOUNCEMENTS.outside.length >= 40);
  assert.equal(new Set(all).size, all.length);
  for (const t of all) assert.ok(t.length <= 42, t);
  const mean = (l) => l.reduce((s, t) => s + t.length, 0) / l.length;
  assert.ok(Math.abs(mean(ANNOUNCEMENTS.shelter) - mean(ANNOUNCEMENTS.outside)) < 3, 'length must not hint');
});

test('the window shrinks smoothly, stays above the floor, and is kinder to children', () => {
  for (const mode of Object.values(MODES)) {
    let prev = Infinity;
    for (let r = 0; r < 200; r++) {
      const w = windowFor(mode, r, 0, 'קצר');
      assert.ok(w <= prev && w >= mode.windowFloor);
      prev = w;
    }
  }
  for (let r = 0; r < 100; r++) assert.ok(windowFor(MODES.kids, r, 0, 'x') > windowFor(MODES.regular, r, 0, 'x') * 1.4);
});
