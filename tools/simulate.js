// Monte Carlo balance check that plays the real rules (src/core/game.js) with modelled people.
// It supports choosing numbers; it does not replace tests with real players.
import { MODES } from '../src/config.js';
import { Game } from '../src/core/game.js';
import { createRng } from '../src/core/rng.js';

const GAMES = Number(process.argv[2] || 1500);
const STEP = 25;

// read: ms per character, think: understanding, grab: finding and catching, drag: ms per 100 css px,
// misread: chance to understand wrongly, slip: chance to miss the first grab, fatigue: slower per minute.
const PEOPLE = {
  regular: {
    'מתחיל': { read: 42, think: 780, grab: 520, drag: 150, misread: 0.07, slip: 0.1, fatigue: 0.03 },
    'ממוצע': { read: 30, think: 520, grab: 400, drag: 115, misread: 0.04, slip: 0.06, fatigue: 0.02 },
    'מיומן': { read: 21, think: 330, grab: 290, drag: 85, misread: 0.02, slip: 0.03, fatigue: 0.01 },
  },
  kids: {
    'ילד צעיר': { read: 60, think: 1250, grab: 850, drag: 230, misread: 0.06, slip: 0.18, fatigue: 0.04 },
    'ילד בוגר': { read: 35, think: 800, grab: 560, drag: 160, misread: 0.035, slip: 0.1, fatigue: 0.03 },
    'הורה': { read: 24, think: 420, grab: 380, drag: 110, misread: 0.015, slip: 0.05, fatigue: 0.01 },
  },
};

function gauss(rng) {
  return Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
}

function play(modeId, p, seed, distance) {
  const rng = createRng(seed ^ 0x9e3779b9);
  let clock = 0;
  let inShelter = false;
  let plan = null;
  const game = new Game(modeId, {
    rng: createRng(seed),
    on(type, e) {
      if (type === 'arrive') { inShelter = false; plan = null; }
      if (type !== 'announce') return;
      const vary = () => Math.max(0.55, 1 + gauss(rng) * 0.22);
      const tired = 1 + (p.fatigue * game.elapsed) / 60000;
      const chars = game.mode.hint ? 6 : e.text.length; // children read only the short hint
      let ms = 160 + chars * p.read * vary() + p.think * vary() * tired;
      const understood = rng.next() < p.misread ? e.category !== 'shelter' : e.category === 'shelter';
      if (understood !== inShelter) {
        ms += p.grab * vary() * (rng.next() < p.slip ? 2 : 1);
        ms += ((p.drag * distance) / 100) * vary();
      }
      plan = { at: clock + ms, to: understood };
    },
  });
  while (game.phase !== 'over' && clock < 15 * 60000) {
    clock += STEP;
    if (plan && clock >= plan.at) { inShelter = plan.to; plan = null; }
    game.update(STEP, inShelter);
  }
  return { score: game.score, sec: clock / 1000, cycle: game.cycle, place: game.cycle * 5 + game.placeIndex + 1 };
}

const q = (list, x) => list[Math.min(list.length - 1, Math.floor(list.length * x))];

export function run(modeId, name, distance, games = GAMES) {
  const all = Array.from({ length: games }, (_, i) => play(modeId, PEOPLE[modeId][name], i * 7919 + 13, distance));
  const by = (k) => all.map((r) => r[k]).sort((a, b) => a - b);
  const [score, sec] = [by('score'), by('sec')];
  return {
    mode: MODES[modeId].name, player: name, 'drag px': distance,
    'score p10': q(score, 0.1), 'score med': q(score, 0.5), 'score p90': q(score, 0.9),
    'sec p10': Math.round(q(sec, 0.1)), 'sec med': Math.round(q(sec, 0.5)), 'sec p90': Math.round(q(sec, 0.9)),
    '>1 place %': Math.round((100 * all.filter((r) => r.place > 1).length) / games),
    'all places %': Math.round((100 * all.filter((r) => r.cycle > 0).length) / games),
  };
}

const rows = [];
for (const mode of Object.keys(PEOPLE)) for (const name of Object.keys(PEOPLE[mode])) for (const d of [180, 320]) rows.push(run(mode, name, d));
console.table(rows);
