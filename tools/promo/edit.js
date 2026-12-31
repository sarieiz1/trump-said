// The edit: which pieces of the recorded shots appear, where, with which captions. Runs in the browser.
const FPS = 30;
const NAVY = '#1b2150';
const GOLD = '#ffd34d';
const RED = '#d3202c';
const GREEN = '#0d8a43';
const URL_TEXT = 'sarieiz1.github.io/trump-said';
const CREDIT = 'רעיון ויצירה – שרי אייזנבך';
const DISCLAIMER = 'משחק סאטירי. ההכרזות מומצאות.';

// A segment: pieces = [shot, from, to] in shot frames; zoom = [segmentFrame, factor] keys;
// cap = [segmentFrame, line, text, colour of the pill]
const attack = (from, to) => ({ pieces: [['attack', from, to]], cap: [[0, 0, 'יש תקיפה?'], [Math.max(0, 14 - from), 1, 'לממ"ד!', RED]] });
const deal = (from, to, z) => ({ pieces: [['deal', from, to]], zoom: [[z, 1], [z + 12, 1.55]], cap: [[0, 0, 'מדברים על עסקה?'], [20 - from, 1, 'החוצה!', GREEN]] });
const nap = (a, b, c, d) => ({ pieces: [['nap', a, b], ['nap', c, d]], zoom: [[b - a - 4, 1], [b - a + 10, 1.6]], cap: [[0, 0, 'ויש מי שמנצל את הזמן'], [b - a, 1, 'לנמנום 😴', NAVY]] });
const place = (shot, from, to, word) => ({ pieces: [[shot, from, to]], zoom: [[24, 1], [36, 1.5]], cap: [[0, 0, word[0]], [3, 1, word[1], NAVY]] });
const oops = (from, to) => ({ pieces: [['oops', from, to]], zoom: [[8, 1], [20, 1.4]], cap: [[0, 0, 'טעית?'], [36 - from, 1, 'השפיות יורדת!', RED]] });

const EDITS = {
  sq: {
    size: [1440, 1440],
    music: 'market',
    timeline: [
      { card: 'intro', len: 63 },
      attack(2, 72),
      deal(10, 104, 58),
      nap(12, 52, 92, 128),
      { pieces: [['travel', 0, 30]], cap: [[0, 0, 'ועוברים'], [3, 1, '5 מקומות', NAVY]], travel: true },
      place('work', 16, 68, ['גם', 'בעבודה']),
      place('market', 14, 66, ['גם', 'בסופר']),
      place('wedding', 18, 72, ['גם', 'בחתונה']),
      place('vacation', 16, 72, ['ואפילו', 'בחופשה']),
      oops(22, 74),
      { card: 'end', len: 117 },
    ],
  },
  v: {
    size: [1080, 1920],
    music: 'market',
    timeline: [
      attack(11, 62),
      { card: 'logo', len: 36 },
      deal(14, 92, 52),
      nap(14, 46, 92, 124),
      place('vacation', 18, 66, ['ואפילו', 'בחופשה']),
      place('wedding', 20, 66, ['גם', 'בחתונה']),
      place('market', 16, 60, ['גם', 'בסופר']),
      place('work', 18, 60, ['גם', 'בעבודה']),
      oops(26, 70),
      { card: 'end', len: 108 },
    ],
  },
};

// The calm cut: fewer moments, each given time. Dissolves instead of pushes, two slow zooms.
const round = (shot, from, to, first, second, colour, zoom) => ({ pieces: [[shot, from, to]], zoom, cap: [[8, 0, first], [40, 1, second, colour]] });
const calmRounds = [
  round('c-attack', 0, 150, 'הוא מכריז על תקיפה?', 'גררו לממ"ד!', RED),
  round('c-deal', 0, 174, 'מדברים על עסקה?', 'גררו החוצה!', GREEN, [[122, 1], [156, 1.38]]),
  { pieces: [['c-nap', 20, 180]], zoom: [[98, 1], [134, 1.42]], cap: [[8, 0, 'ובזמן שמחכים בממ"ד...'], [78, 1, 'אפשר לנמנם 😴', NAVY]] },
  { pieces: [['c-wedding', 0, 102]], cap: [[6, 0, 'וממשיכים'], [20, 1, 'גם בחתונה', NAVY]] },
  { pieces: [['c-vacation', 0, 102]], cap: [[6, 0, 'ואפילו'], [20, 1, 'בחופשה', NAVY]] },
];
EDITS['sq-calm'] = { size: [1440, 1440], music: 'home', calm: true, timeline: [{ card: 'intro', len: 75 }, ...calmRounds, { card: 'end', len: 135 }] };
EDITS['v-calm'] = { size: [1080, 1920], music: 'home', calm: true, timeline: [
  { pieces: [['c-attack', 8, 150]], cap: [[0, 0, 'הוא מכריז על תקיפה?'], [34, 1, 'גררו לממ"ד!', RED]] }, // opens with bubble and question already there
  ...calmRounds.slice(1), { card: 'end', len: 135 },
] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const out3 = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const back = (t) => { const k = clamp(t, 0, 1) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };

const cache = new Map();
function image(src) {
  if (!cache.has(src)) {
    const i = new Image();
    i.src = src;
    cache.set(src, i.decode().then(() => i));
    if (cache.size > 80) cache.delete(cache.keys().next().value);
  }
  return cache.get(src);
}

let format, edit, canvas, ctx, W, H, metas = {}, segments = [], total = 0, art = {};

window.setup = async (fmt) => {
  format = fmt.split('-')[0]; // 'sq-calm' is the square format, cut differently
  edit = EDITS[fmt];
  [W, H] = edit.size;
  canvas = document.querySelector('canvas');
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingQuality = 'high';
  for (const s of edit.timeline) {
    const len = s.card ? s.len : s.pieces.reduce((n, [, a, b]) => n + b - a, 0);
    segments.push({ ...s, start: total, len });
    total += len;
    for (const [id] of s.pieces ?? []) metas[id] ??= await (await fetch(`/raw/${format}/${id}/meta.json`)).json();
  }
  for (const [k, f] of [['logo', 'logo'], ['tall', 'title-portrait'], ['wide', 'title-landscape'], ['curtain', 'curtain']]) art[k] = await image(`/assets/ui/${f}.webp`);
  await Promise.all([document.fonts.load('900 80px Rubik', 'אבג abc ?!.,'), document.fonts.load('700 80px Fredoka', 'אבג abc ?!.,–'), document.fonts.load('80px "Noto Color Emoji"', '😴')]);
  return total;
};

/** Sound events of the game, moved to their new place in time. */
window.soundtrack = () => {
  const events = [];
  for (const s of segments) {
    if (s.card) {
      if (!edit.calm || s.card === 'end' || !s.start) events.push({ t: s.start / FPS, name: s.card === 'end' ? 'record' : 'travel' });
      continue;
    }
    if (!edit.calm) events.push({ t: s.start / FPS, name: 'whoosh' });
    let at = s.start;
    for (const [id, a, b] of s.pieces) {
      // a sound that started just before the cut still belongs to the first frame
      for (const e of metas[id].events) if (e.f >= a - (e.name === 'flash' ? 12 : 4) && e.f < b) events.push({ t: (at + Math.max(0, e.f - a)) / FPS, name: e.name, ms: e.ms });
      at += b - a;
    }
  }
  return { events, seconds: total / FPS, music: edit.music };
};

function text(str, x, y, { size = 80, font = 'Rubik', weight = 900, color = '#fff', max = 1e9, stroke, lw = 12 } = {}) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const set = (s) => (ctx.font = `${weight} ${s}px ${font}, "Noto Color Emoji", sans-serif`);
  set(size);
  const w = ctx.measureText(str).width;
  if (w > max) { size *= max / w; set(size); }
  if (stroke) { ctx.lineJoin = 'round'; ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  const width = ctx.measureText(str).width;
  ctx.restore();
  return width;
}

function rrect(x, y, w, h, r, fill, border, bw = 8) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (border) { ctx.lineWidth = bw; ctx.strokeStyle = border; ctx.stroke(); }
}

/** A label that pops in. */
function pill(str, x, y, { size, fill, color = '#fff', border = '#fff', max, k = 1, font = 'Rubik', tilt = 0, soft = false }) {
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (soft) ctx.globalAlpha = clamp(k, 0, 1);
  const s = soft ? 0.9 + 0.1 * out3(k) : back(k);
  ctx.scale(s, s);
  ctx.font = `900 ${size}px ${font}, "Noto Color Emoji"`;
  ctx.direction = 'rtl';
  const w = Math.min(ctx.measureText(str).width, max) + size * 0.9;
  const h = size * 1.45;
  ctx.shadowColor = 'rgba(5,6,30,.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  rrect(-w / 2, -h / 2, w, h, h / 2, fill);
  ctx.shadowColor = 'transparent';
  rrect(-w / 2, -h / 2, w, h, h / 2, fill, border, Math.max(5, size * 0.07));
  text(str, 0, size * 0.03, { size, color, max, font });
  ctx.restore();
}

function sparkles(cx, cy, age, n = 14, reach = 420) {
  if (age < 0 || age > 24) return;
  const k = out3(age / 24);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const d = reach * k * (0.6 + 0.4 * ((i * 7) % 5) / 5);
    const r = (22 + (i % 3) * 9) * (1 - age / 24);
    ctx.save();
    ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7);
    ctx.rotate(a + k * 3);
    ctx.fillStyle = i % 3 ? GOLD : '#fff';
    ctx.beginPath();
    for (let p = 0; p < 10; p++) ctx[p ? 'lineTo' : 'moveTo'](Math.cos((p * Math.PI) / 5) * (p % 2 ? r * 0.45 : r), Math.sin((p * Math.PI) / 5) * (p % 2 ? r * 0.45 : r));
    ctx.fill();
    ctx.restore();
  }
}

function curtainBack() {
  const i = art.curtain;
  const k = Math.max(W / i.width, H / i.height);
  ctx.drawImage(i, (W - i.width * k) * 0.4, H - i.height * k, i.width * k, i.height * k);
}

function logo(cx, top, width, k, t) {
  if (k <= 0) return;
  const h = width * art.logo.height / art.logo.width;
  ctx.save();
  ctx.translate(cx, top + h / 2 + Math.sin(t / 14) * 6);
  ctx.rotate((1 - out3(k)) * -0.12);
  const s = 0.3 + 0.7 * back(k);
  ctx.scale(s, s);
  ctx.globalAlpha = clamp(k * 4, 0, 1);
  ctx.shadowColor = 'rgba(10,20,70,.4)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(art.logo, -width / 2, -h / 2, width, h);
  ctx.restore();
}

// ---------- the title cards

function card(kind, f, len) {
  const z = 1.08 - 0.08 * out3(f / len); // slow push out, so the card never stands still
  if (format === 'sq') {
    const i0 = H - (W * art.wide.height) / art.wide.width; // where the picture starts
    const sky = ctx.createLinearGradient(0, 0, 0, i0 + 200);
    sky.addColorStop(0, '#2478d8');
    sky.addColorStop(i0 / (i0 + 200), '#43a1fc'); // the picture's own sky at its upper edge
    sky.addColorStop(1, '#6ab8fc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    const i = art.wide;
    const h = W * i.height / i.width;
    const top = H - h;
    const tmp = document.createElement('canvas');
    tmp.width = W;
    tmp.height = Math.ceil(h * z);
    const t = tmp.getContext('2d');
    t.drawImage(i, (W - W * z) / 2, 0, W * z, h * z);
    const fade = t.createLinearGradient(0, 0, 0, 90);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    t.globalCompositeOperation = 'destination-out';
    t.fillStyle = fade;
    t.fillRect(0, 0, W, 90);
    ctx.drawImage(tmp, 0, H - tmp.height);
    if (kind === 'intro') {
      logo(W / 2, 40, 760, (f + 7) / 14, f); // already there in the first frame, which is the thumbnail
      sparkles(W / 2, 300, f - 9, 16, 620);
      pill('הוא מכריז, אתם גוררים.', W / 2, 620 + (1 - out3((f - 18) / 10)) * 40, { size: 84, fill: NAVY, max: 1200, k: (f - 18) / 10, font: 'Fredoka' });
    } else {
      logo(W / 2, 26, 620, f / 14, f);
      sparkles(W / 2, 260, f - 6, 18, 650);
      pill('נראה אתכם מבינים אותו!', W / 2, 548, { size: 96, fill: RED, max: 1240, k: (f - 14) / 10, tilt: -0.025 });
      pill(CREDIT, W / 2, 1312, { size: 56, fill: NAVY, border: GOLD, max: 1200, k: (f - 28) / 10, font: 'Fredoka' });
      ctx.globalAlpha = out3((f - 36) / 12);
      text(DISCLAIMER, W / 2, 1402, { size: 34, weight: 700, font: 'Fredoka', stroke: NAVY, lw: 10 });
      ctx.globalAlpha = 1;
    }
    return;
  }
  const i = art.tall;
  const k = Math.max(W / i.width, H / i.height) * z;
  ctx.drawImage(i, (W - i.width * k) / 2, (H - i.height * k) / 2, i.width * k, i.height * k);
  if (kind === 'logo') {
    logo(W / 2, 170, 920, (f + 2) / 12, f);
    sparkles(W / 2, 460, f - 5, 18, 620);
    pill('הוא מכריז, אתם גוררים.', W / 2, 850, { size: 72, fill: NAVY, max: 960, k: (f - 9) / 9, font: 'Fredoka' });
    return;
  }
  const shade = ctx.createLinearGradient(0, 1300, 0, H);
  shade.addColorStop(0, 'rgba(16,20,66,0)');
  shade.addColorStop(0.55, 'rgba(16,20,66,.86)');
  shade.addColorStop(1, 'rgba(16,20,66,.96)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 1300, W, H - 1300);
  logo(W / 2, 120, 900, f / 14, f);
  sparkles(W / 2, 420, f - 6, 18, 620);
  pill('הוא מכריז, אתם גוררים.', W / 2, 800, { size: 72, fill: NAVY, max: 960, k: (f - 12) / 10, font: 'Fredoka' });
  const beat = 1 + Math.max(0, Math.sin((f - 30) / 5)) * 0.045;
  ctx.save();
  ctx.translate(W / 2, 1530);
  ctx.scale(beat, beat);
  pill('שחקו עכשיו! 👇', 0, 0, { size: 112, fill: GOLD, color: NAVY, max: 900, k: (f - 20) / 10 });
  ctx.restore();
  ctx.globalAlpha = out3((f - 28) / 10);
  text(URL_TEXT, W / 2, 1650, { size: 52, weight: 700, font: 'Fredoka', max: 1000 });
  text(CREDIT, W / 2, 1735, { size: 52, weight: 700, font: 'Fredoka', color: GOLD, max: 1000 });
  text(DISCLAIMER, W / 2, 1808, { size: 32, weight: 600, font: 'Fredoka', color: '#cfd4ff' });
  ctx.globalAlpha = 1;
}

// ---------- gameplay

const screen = () => (format === 'sq' ? { x: 48, y: 40, w: 765, h: 1360, r: 54 } : { x: 20, y: 360, w: 1040, h: 1560, r: 30 });

function sourceOf(s, f) {
  let n = f;
  for (const [id, a, b] of s.pieces) {
    if (n < b - a) return [id, a + n];
    n -= b - a;
  }
  const [id, , b] = s.pieces.at(-1);
  return [id, b - 1];
}

function zoomOf(s, f) {
  if (!s.zoom) return 1;
  const [[a, za], [b, zb]] = s.zoom;
  const t = clamp((f - a) / (b - a), 0, 1);
  return za + (zb - za) * (t * t * (3 - 2 * t));
}

async function footage(s, f, dx) {
  const R = screen();
  const [id, n] = sourceOf(s, f);
  const meta = metas[id];
  const img = await image(`/raw/${format}/${id}/${String(n).padStart(4, '0')}.jpg`);
  const k = R.w / img.width;
  const z = zoomOf(s, f);
  // look at where the man ends up in this segment, so the camera does not chase him around
  const [eid, en] = sourceOf(s, s.len - 1);
  const who = s.travel ? { x: meta.vp.width / 2, y: meta.vp.height / 2 } : metas[eid].frames[en];
  const toImg = img.width / meta.vp.width;
  const w = img.width / z;
  const h = R.h / k / z;
  const blend = clamp((z - 1) * 3, 0, 1);
  const sx = clamp(who.x * toImg - w / 2, 0, img.width - w) * blend;
  const sy = clamp(who.y * toImg - h / 2, 0, img.height - h) * blend;
  ctx.drawImage(img, sx, sy, w, Math.min(h, img.height - sy), R.x + dx, R.y, R.w, Math.min(R.h, (img.height - sy) * k * z));
}

async function game(s, f, prev) {
  const R = screen();
  curtainBack();
  ctx.fillStyle = 'rgba(14,17,56,.55)';
  ctx.fillRect(0, 0, W, H);
  if (format === 'sq') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 18;
    rrect(R.x - 16, R.y - 16, R.w + 32, R.h + 32, R.r + 14, '#0b0d22');
    ctx.restore();
    rrect(R.x - 16, R.y - 16, R.w + 32, R.h + 32, R.r + 14, '#0b0d22', GOLD, 6);
  }
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(R.x, R.y, R.w, R.h, R.r);
  ctx.clip();
  const slide = 7;
  if (!edit.calm && prev && !prev.card && f < slide && !s.travel) { // push the previous scene out
    const e = out3(f / slide);
    await footage(prev, prev.len - 1, R.w * e);
    await footage(s, f, -R.w * (1 - e));
  } else await footage(s, f, 0);
  if (!edit.calm && f < 3 && prev?.card) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - f / 3)})`; ctx.fillRect(R.x, R.y, R.w, R.h); }
  ctx.restore();

  const cx = format === 'sq' ? 1127 : W / 2;
  if (format === 'sq') {
    logo(cx, 70, 500, 1, s.start + f);
    ctx.globalAlpha = 0.9;
    text('הוא מכריז,', cx, 1260, { size: 62, weight: 700, font: 'Fredoka', color: GOLD });
    text('אתם גוררים.', cx, 1334, { size: 62, weight: 700, font: 'Fredoka', color: GOLD });
    ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, R.y - 7, W, 7);
  }
  for (const [at, line, str, color] of s.cap ?? []) {
    const k = (f - at + (at === 0 ? (s.start ? 3 : edit.calm ? 12 : 8) : 0)) / (edit.calm ? 12 : 8);
    if (k <= 0) continue;
    if (format === 'sq') {
      if (line === 0) {
        const words = str.split(' ');
        const rows = str.length > 12 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [str];
        ctx.globalAlpha = clamp(k * 2, 0, 1);
        rows.forEach((row, i) => text(row, cx, 640 - (rows.length - 1) * 68 + i * 136 + (1 - out3(k)) * 40, { size: 118, max: 560, stroke: NAVY, lw: 16 }));
        ctx.globalAlpha = 1;
      } else pill(str, cx, 890, edit.calm ? { size: 100, fill: color, max: 500, k, soft: true } : { size: 112, fill: color, max: 470, k, tilt: -0.035 });
    } else if (line === 0) {
      ctx.globalAlpha = clamp(k * 2, 0, 1);
      text(str, cx, 184 + (1 - out3(k)) * 30, { size: 84, max: 1000, stroke: NAVY, lw: 14 });
      ctx.globalAlpha = 1;
    } else pill(str, cx, 288, { size: 84, fill: color, max: 900, k, tilt: edit.calm ? 0 : -0.02, soft: edit.calm });
  }
}

async function draw(i, f) {
  const s = segments[i];
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  if (s.card) {
    card(s.card, f, s.len);
    if (!edit.calm && s.start && f < 8) { // open like a flash
      ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - f / 8)})`;
      ctx.fillRect(0, 0, W, H);
    }
  } else await game(s, f, segments[i - 1]);
}

const under = document.createElement('canvas');
window.render = async (n) => {
  const i = segments.findIndex((s) => n >= s.start && n < s.start + s.len);
  const f = n - segments[i].start;
  const dissolve = 12;
  if (edit.calm && i && f < dissolve) { // the last picture of the previous part fades away over this one
    await draw(i - 1, segments[i - 1].len - 1);
    under.width = W;
    under.height = H;
    under.getContext('2d').drawImage(canvas, 0, 0);
    await draw(i, f);
    ctx.globalAlpha = 1 - (f + 1) / (dissolve + 1);
    ctx.drawImage(under, 0, 0);
    ctx.globalAlpha = 1;
  } else await draw(i, f);
  return canvas.toDataURL('image/jpeg', 0.95);
};
