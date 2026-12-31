import { ENDINGS, TRAVEL_LINES } from './announcements.js';
import { Audio } from './audio.js';
import { BRAND, MODES, PLACES, TIMING } from './config.js';
import { Game } from './core/game.js';
import { createRng } from './core/rng.js';
import { Input } from './input.js';
import { haptic, records, shareResult, store } from './platform.js';
import { countEnd, countShare, countStart, countVisit } from './stats.js';
import { Hud, routeHtml } from './ui/hud.js';
import { Actor } from './view/actor.js';
import { Announcer } from './view/announcer.js';
import { Assets } from './view/assets.js';
import { Effects } from './view/effects.js';
import { Stage } from './view/stage.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const assets = new Assets();
const audio = new Audio({ muted: store.get('muted', false), music: store.get('music', true) });
const hud = new Hud();
const effects = new Effects();
const announcer = new Announcer();
const stage = new Stage($('stage'), assets);
const actor = new Actor({ effects, sound: (s) => audio.play(s), haptic });

let game = null;
let screen = 'title';
let paused = false;
let wide = null;
let lastEnding = null;

const input = new Input($('stage'), {
  stage,
  getActor: () => (game ? actor : null),
  canDrag: () => screen === 'play' && !paused && game.phase !== 'travel' && game.phase !== 'over',
});

// ---------- screens

function show(name) {
  screen = name;
  document.body.dataset.screen = name;
  $('screen-title').hidden = name !== 'title';
  $('screen-over').hidden = name !== 'over';
  $('screen-pause').hidden = !paused;
  hud.show(name === 'play');
}

function refreshTitle() {
  for (const el of document.querySelectorAll('[data-best]')) {
    const best = records.best(el.dataset.best);
    el.textContent = best ? `השיא שלכם: ${best}` : el.dataset.best === 'kids' ? 'עם רמז בכל הכרזה' : '';
  }
}

const loadCore = () => Promise.all([
  assets.load('curtain', 'assets/ui/curtain.webp'),
  assets.sprite('trump'),
  document.fonts.load('700 20px Fredoka', 'אבג'),
  document.fonts.load('800 20px Rubik', 'אבג'),
]);

async function start(modeId) {
  audio.unlock();
  audio.play('tap');
  $('loading').hidden = false;
  try {
    await Promise.all([loadCore(), assets.place(PLACES[0], window.innerWidth > window.innerHeight * 1.05)]);
  } catch {
    $('loading').querySelector('span').textContent = 'הטעינה נכשלה. נסו שוב.';
    setTimeout(() => {
      $('loading').hidden = true;
      $('loading').querySelector('span').textContent = 'רגע, הוא מנסח';
    }, 1800);
    return;
  }
  $('loading').hidden = true;
  paused = false;
  const seed = params.has('seed') ? Number(params.get('seed')) : undefined;
  game = new Game(modeId, { rng: createRng(seed), on: onGame });
  countStart(game.mode);
  effects.list = [];
  hud.clear();
  hud.score(0);
  hud.sanity(game.sanity);
  hud.place(game.place, 0);
  wide = null;
  show('play');
  relayout();
  audio.startMusic(game.place);
  assets.place(PLACES[1], stage.wide).catch(() => {});
}

function pause() {
  if (screen !== 'play' || paused || game.phase === 'over') return;
  input.release();
  paused = true;
  audio.suspend();
  audio.stopMusic();
  $('screen-pause').hidden = false;
}

function resume() {
  if (!paused) return;
  paused = false;
  last = performance.now();
  $('screen-pause').hidden = true;
  audio.unlock();
  audio.startMusic(game.place);
}

function quit() {
  paused = false;
  game = null;
  loadingPlace = false;
  $('screen-travel').hidden = true;
  audio.stopMusic();
  refreshTitle();
  show('title');
}

// ---------- what the rules tell us

function onGame(type, e) {
  switch (type) {
    case 'announce': {
      actor.moved = false;
      hud.announce(e.text, e.category, game.mode.hint);
      // Same sound, gesture and length rule for both categories.
      const ms = Math.min(1900, 520 + e.text.length * 42);
      announcer.speak(ms);
      audio.play('flash');
      setTimeout(() => !paused && screen === 'play' && audio.talk(ms - 200), 260);
      return;
    }
    case 'result':
      hud.time(0);
      if (e.ok) {
        hud.score(e.score, true);
        hud.place(game.place, game.placeScore);
        audio.play(e.recovered ? 'recover' : 'ok');
        const top = actor.y - actor.map.hero * 0.9;
        effects.burst('star', actor.x, top, 7, { up: 90, size: 15 });
        effects.add({ kind: 'text', text: '+1', x: actor.x, y: top - 40, vy: -90, size: 58, life: 850, color: '#ffd34d' });
        actor.cheer();
        if (e.recovered) hud.toast('עשר ברצף! חזר קצת שפיות', 1200);
      } else {
        audio.play('bad');
        haptic(40);
        actor.confuse();
        hud.sanity(e.sanity, true);
        hud.toast(e.category === 'shelter' ? 'אופס, היה צריך לממ"ד' : 'אופס, היה צריך החוצה', 1150);
      }
      return;
    case 'clear':
      return hud.clear();
    case 'travel':
      return travel(e);
    case 'arrive':
      $('screen-travel').classList.add('out');
      setTimeout(() => ($('screen-travel').hidden = true), 280);
      return;
    case 'over':
      return finish(e);
  }
}

function travel({ place, cycle }) {
  input.release();
  hud.clear();
  audio.stopMusic();
  audio.play('travel');
  const el = $('screen-travel');
  $('travel-line').textContent = TRAVEL_LINES[place][Math.min(cycle, 1)];
  $('route').innerHTML = routeHtml(PLACES.indexOf(place), cycle);
  el.classList.remove('out');
  el.hidden = false;
  // The next pictures were fetched long ago; if the network is slow the clock simply waits.
  loadingPlace = true;
  const trip = game;
  const swap = () =>
    game === trip && assets.place(place, stage.wide).then(() => {
      setTimeout(() => {
        if (game !== trip) return;
        relayout(true);
        hud.place(place, 0);
        loadingPlace = false;
        if (!paused) audio.startMusic(place);
        const next = PLACES[(PLACES.indexOf(place) + 1) % PLACES.length];
        assets.place(next, stage.wide).catch(() => {});
      }, 420);
    }, () => setTimeout(swap, 1500));
  swap();
}

function finish({ score }) {
  input.release();
  audio.stopMusic();
  const mode = game.mode.id;
  const isNew = records.submit(mode, score);
  countEnd(game.mode, score);
  audio.play(isNew ? 'record' : 'over');
  let line = pick(ENDINGS);
  while (line === lastEnding) line = pick(ENDINGS);
  lastEnding = line;
  $('ending').textContent = line;
  $('final').textContent = score;
  $('final-label').textContent = score === 1 ? 'הכרזה מוצלחת' : 'הכרזות מוצלחות';
  $('best').textContent = isNew ? 'שיא אישי חדש!' : `השיא האישי: ${records.best(mode)}`;
  $('best').classList.toggle('new', isNew);
  $('btn-share').textContent = 'שיתוף התוצאה';
  show('over');
}

// ---------- size, orientation, background

let loadingPlace = false;

function relayout(newPlace = false) {
  if (!game) return;
  const flipped = wide !== null && wide !== window.innerWidth > window.innerHeight * 1.05;
  const place = game.place;
  if (flipped) input.release();
  const L = stage.resize(place);
  hud.layout(L);
  if (newPlace || wide === null) {
    actor.enter(place, stage.map, stage.view, 'outside', null);
  } else if (flipped) {
    // the other orientation has another picture: keep the side and the room, then let the player breathe
    actor.enter(place, stage.map, stage.view, actor.side, actor.zone?.id);
    if (!assets.hasPlace(place, stage.wide)) {
      loadingPlace = true;
      assets.place(place, stage.wide).finally(() => {
        loadingPlace = false;
        stage.still = null;
      });
    }
    pause();
  } else {
    actor.setView(stage.view);
  }
  wide = stage.wide;
}

// ---------- main loop

let last = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, now - last); // a frozen tab or a hiccup never eats response time
  last = now;
  if (!game || screen === 'title') return;
  if (!paused) {
    if (!loadingPlace && screen === 'play') game.update(dt, actor.inShelter);
    if (!game) return;
    if (game.phase === 'window' || game.phase === 'enter') hud.time(game.timeLeft);
    actor.update(dt);
    effects.update(dt);
    announcer.update(dt);
  }
  stage.draw({ actor, effects, announcer, time: now });
}

// ---------- wiring

for (const el of document.querySelectorAll('[data-brand]')) el.textContent = BRAND[el.dataset.brand];
for (const b of document.querySelectorAll('[data-start]')) b.addEventListener('click', () => start(b.dataset.start));
$('btn-pause').addEventListener('click', pause);
$('btn-resume').addEventListener('click', resume);
$('btn-quit').addEventListener('click', quit);
$('btn-home').addEventListener('click', quit);
$('btn-again').addEventListener('click', () => start(game.mode.id));
$('btn-mute').addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.muted);
  store.set('muted', audio.muted);
  paintSound();
});
$('btn-music').addEventListener('click', () => {
  audio.setMusic(!audio.musicOn);
  store.set('music', audio.musicOn);
  paintSound();
});
$('btn-share').addEventListener('click', async () => {
  const n = game.score;
  countShare();
  // The link is part of the text, so the blank lines look the same in every app.
  const text = `הצלחתי להבין ${n === 1 ? 'הכרזה אחת' : `${n} הכרזות`} של טראמפ!\nוגם זה לא היה קל... 😂\nנראה אתכם מצליחים יותר!\n\n${BRAND.url}`;
  const how = await shareResult({ text });
  if (how === 'copied') $('btn-share').textContent = 'הועתק! אפשר להדביק';
  if (how === 'failed') $('btn-share').textContent = 'השיתוף לא נתמך כאן';
});

function paintSound() {
  document.body.classList.toggle('muted', audio.muted);
  $('btn-mute').setAttribute('aria-label', audio.muted ? 'הפעלת קול' : 'השתקה');
  $('btn-music').textContent = `מוזיקה: ${audio.musicOn ? 'פועלת' : 'כבויה'}`;
  $('btn-music').setAttribute('aria-pressed', audio.musicOn);
}

document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('pagehide', pause);
window.addEventListener('blur', () => screen === 'play' && document.hidden && pause());
window.addEventListener('resize', () => relayout());
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' && e.key !== 'p') return;
  if (paused) resume();
  else pause();
});
document.addEventListener('gesturestart', (e) => e.preventDefault());

paintSound();
refreshTitle();
show('title');
countVisit();

loadCore().catch(() => {});
assets.place(PLACES[0], window.innerWidth > window.innerHeight * 1.05).catch(() => {});
requestAnimationFrame(frame);

// Handles for the browser tests; they read state and never change the rules.
if (params.has('test')) {
  window.__game = { get game() { return game; }, actor, stage, assets, effects, audio, get paused() { return paused; }, TIMING };
}
