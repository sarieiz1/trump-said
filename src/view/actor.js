import { clamp, clampToShelter, inShelter, zoneAt } from '../core/geometry.js';
import { ATLAS } from '../data/atlas.js';
import { ACTS, CORE, SHELTER_ACTS, SPRITES } from '../data/scenes.js';

const STAND = 488; // height in sheet pixels of the standing figure; one scale for every pose

/**
 * The man. He owns his position (picture coordinates), animation and which side he is on.
 * `side` changes only through place(), grab() and drop(): walking around never crosses the line.
 */
export class Actor {
  constructor({ effects, sound, haptic = () => {} }) {
    this.fx = effects;
    this.sound = sound;
    this.haptic = haptic;
    this.t = 0;
    this.angle = 0;
    this.spin = 0;
    this.lift = 0;
    this.squash = 0;
    this.flip = 1;
  }

  /** Puts him in a zone without animation. */
  enter(place, map, view, side = 'outside', zoneId = null) {
    this.place = place;
    this.map = map;
    this.view = view;
    this.side = side;
    this.held = false;
    this.lift = this.angle = this.spin = 0;
    if (side === 'shelter') {
      [this.x, this.y] = clampToShelter(map, view, ...map.shelter.chair);
      this.zone = null;
      this.#act('phone');
    } else {
      this.zone = map.zones.find((z) => z.id === zoneId) ?? map.zones[0];
      [this.x, this.y] = this.#inView(this.zone.at);
      this.#act(this.zone.act);
    }
  }

  /** Same place and size of world, but the visible part changed. */
  setView(view) {
    this.view = view;
    if (!this.held) [this.x, this.y] = this.side === 'shelter' && !this.act?.lie ? clampToShelter(this.map, view, this.x, this.y) : this.#inView([this.x, this.y]);
  }

  get inShelter() {
    return this.held ? inShelter(this.map, this.x, this.y) : this.side === 'shelter';
  }

  get scale() {
    return this.map.hero / STAND;
  }

  #inView([x, y]) {
    const m = this.map.hero * 0.22;
    return [clamp(x, this.view.x0 + m, this.view.x1 - m), clamp(y, this.view.y0 + m, this.view.y1 - m * 0.3)];
  }

  // ---------- picking up and putting down

  /** Forgiving catch test around the visible body; `pad` is in picture pixels. */
  hit(x, y, pad) {
    const [l, t, r, b] = this.#body();
    return x > l - pad && x < r + pad && y > t - pad && y < b + pad;
  }

  #body() {
    const [, , w, h, ax, ay] = this.#frame();
    const k = this.scale;
    const [cx, cy] = this.act?.lie && this.state === 'act' ? [w / 2, h / 2] : [ax, ay];
    return [this.x - cx * k, this.y - this.lift - cy * k, this.x + (w - cx) * k, this.y - this.lift + (h - cy) * k];
  }

  grab(x, y) {
    if (this.act?.lie && this.state === 'act') this.y += this.map.hero * 0.32; // from lying to hanging feet
    this.held = true;
    this.state = 'held';
    this.act = null;
    this.t = 0;
    this.gx = this.x - x;
    this.gy = clamp(this.y - y, this.map.hero * 0.1, this.map.hero * 1.05);
    this.y = y + this.gy;
    this.spin += (Math.random() < 0.5 ? -1 : 1) * 2.4;
    this.squash = -0.6;
    this.sound('grab');
    this.haptic(12);
    for (const a of [-0.5, 0, 0.5]) {
      this.fx.add({ kind: 'dash', x: this.x + Math.sin(a) * 105, y: this.y - this.map.hero * 1.02 - Math.cos(a) * 24, r: a, size: 11, life: 330, vx: Math.sin(a) * 60, vy: -60 });
    }
  }

  drag(x, y) {
    if (!this.held) return;
    const nx = clamp(x + this.gx, this.view.x0 + 20, this.view.x1 - 20);
    const ny = clamp(y + this.gy, this.view.y0 + 20, this.view.y1 - 8);
    this.spin += clamp((nx - this.x) * -0.03, -1.6, 1.6);
    this.x = nx;
    this.y = ny;
  }

  /** The side is decided here, by the feet, before any landing animation. */
  drop() {
    if (!this.held) return;
    this.side = inShelter(this.map, this.x, this.y) ? 'shelter' : 'outside';
    this.held = false;
    this.#land();
  }

  #land() {
    const { map } = this;
    let target;
    if (this.side === 'shelter') {
      this.zone = null;
      const near = (p, r) => Math.hypot(this.x - p[0], (this.y - p[1]) * 1.4) < map.hero * r;
      const { mattress, chair, shelf } = map.shelter;
      if (near([mattress[0], mattress[1] + map.hero * 0.2], 0.62)) {
        this.pending = 'nap';
        target = mattress;
      } else {
        target = clampToShelter(map, this.view, this.x, this.y);
        this.pending = near(shelf, 0.7) ? 'snack' : near(chair, 0.7) ? 'phone' : ['radio', 'snack', 'phone'][Math.floor(Math.random() * 3)];
      }
    } else {
      this.zone = zoneAt(map, this.x, this.y);
      this.pending = this.zone.act;
      target = this.#inView(this.zone.at);
    }
    this.state = 'fall';
    this.t = 0;
    this.to = target;
  }

  // ---------- reactions

  cheer() {
    if (this.held) return;
    if (this.state !== 'act') return;
    this.squash = 0.8;
    if (!this.moved) return;
    this.resume = this.actId;
    this.state = 'happy';
    this.t = 0;
  }

  confuse() {
    const top = this.y - this.map.hero * 1.12;
    this.fx.add({ kind: 'text', text: '?!', x: this.x + 60, y: top + 20, vy: -50, size: 62, life: 950, color: '#ffd34d' });
    if (this.held) return;
    this.resume = this.actId ?? this.pending;
    if (this.state !== 'act') return;
    this.state = 'confused';
    this.t = 0;
  }

  #act(id) {
    this.actId = id;
    this.act = SHELTER_ACTS[id] ?? ACTS[this.place][id];
    this.state = 'act';
    this.t = 0;
    this.beat = 0;
    this.beatT = 0;
    this.flip = this.side === 'outside' ? this.zone.flip : 1;
    this.stroll = 9000 + Math.random() * 6000;
  }

  // ---------- frame update

  update(dt) {
    const s = Math.min(dt, 50) / 1000;
    this.t += dt;
    // damped pendulum for the dangling body
    this.spin += (-this.angle * 95 - this.spin * 6.5) * s;
    this.angle = clamp(this.angle + this.spin * s, -0.62, 0.62);
    const wantLift = this.held ? this.map.hero * 0.07 : 0;
    this.lift += (wantLift - this.lift) * Math.min(1, s * 18);
    this.squash *= Math.exp(-s * 9);
    this[`_${this.state}`]?.(dt, s);
  }

  _fall() {
    if (this.t < 70) return;
    this.lift = 0;
    this.angle *= 0.2;
    this.spin = 0;
    this.squash = 1;
    this.sound('drop');
    this.haptic(8);
    this.fx.burst('puff', this.x, this.y - 4, 7, { flat: 0.35, g: 0, speed: 130, size: 15 });
    const d = Math.hypot(this.to[0] - this.x, this.to[1] - this.y);
    this.from = [this.x, this.y];
    this.hopMs = d < 12 ? 0 : clamp(150 + d * 0.5, 190, 420);
    this.hopH = clamp(40 + d * 0.18, 45, 120);
    this.state = 'landed';
    this.t = 0;
  }

  _landed() {
    if (this.t < 130) return;
    this.state = 'hop';
    this.t = 0;
  }

  _hop() {
    const k = this.hopMs ? Math.min(1, this.t / this.hopMs) : 1;
    this.x = this.from[0] + (this.to[0] - this.from[0]) * k;
    this.y = this.from[1] + (this.to[1] - this.from[1]) * k;
    this.lift = Math.sin(k * Math.PI) * this.hopH * (this.hopMs ? 1 : 0);
    if (Math.abs(this.to[0] - this.from[0]) > 25) this.flip = this.to[0] < this.from[0] ? -1 : 1;
    if (k < 1) return;
    this.lift = 0;
    this.squash = 0.7;
    this.moved = true;
    this.#act(this.pending);
  }

  _act(dt) {
    this.beatT += dt;
    // small movements that belong to the activity; the feet stay where they are
    if (this.act.bounce) this.lift = Math.abs(Math.sin((this.t / 330) * Math.PI)) * 26;
    if (this.act.float) this.angle = Math.sin(this.t / 520) * 0.05;
    if (this.beatT > this.act.beat[this.beat]) {
      this.beatT = 0;
      this.beat ^= 1;
      if (this.beat) {
        this.sound(this.act.sound);
        this.#actEffect();
      }
    }
    this.stroll -= dt;
    if (this.stroll <= 0) this.#walkTo(this.#strollTarget(), false);
  }

  /** A short walk inside the same side only. */
  #strollTarget() {
    if (this.side === 'outside') return this.#inView(this.zone.roam);
    const dx = (Math.random() < 0.5 ? -1 : 1) * this.map.hero * (0.6 + Math.random() * 0.5);
    return clampToShelter(this.map, this.view, this.x + dx, this.y + (Math.random() - 0.4) * this.map.hero * 0.6);
  }

  #walkTo(to, back) {
    if (this.act?.lie && this.side === 'shelter') this.y += this.map.hero * 0.2;
    this.from = [this.x, this.y];
    this.to = to;
    this.back = back;
    this.walkMs = Math.max(200, Math.hypot(to[0] - this.x, to[1] - this.y) / 0.2);
    this.flip = to[0] < this.x ? -1 : 1;
    this.state = 'walk';
    this.t = 0;
  }

  _walk() {
    const k = Math.min(1, this.t / this.walkMs);
    this.x = this.from[0] + (this.to[0] - this.from[0]) * k;
    this.y = this.from[1] + (this.to[1] - this.from[1]) * k;
    this.lift = Math.abs(Math.sin(this.t / 95)) * 7;
    if (k < 1) return;
    this.lift = 0;
    this.flip = 1;
    if (this.back) return this.#act(this.actId);
    if (this.side === 'shelter') return this.#act(['phone', 'snack', 'radio'][Math.floor(Math.random() * 3)]);
    this.state = 'idle';
    this.t = 0;
  }

  _idle() {
    if (this.t > 1100) this.#walkTo(this.#inView(this.zone.at), true);
  }

  _happy() {
    const k = this.t / 420;
    this.lift = Math.max(0, Math.sin(k * Math.PI)) * 46;
    if (k < 1) return;
    this.lift = 0;
    this.squash = 0.6;
    this.moved = false;
    this.#act(this.resume);
  }

  _confused() {
    if (this.t > 1000) this.#act(this.resume);
  }

  #actEffect() {
    const h = this.map.hero;
    const [hx, hy] = this.act.lie ? [this.x - h * 0.12, this.y - h * 0.42] : [this.x + h * 0.08, this.y - h * 0.72];
    const say = (text, o = {}) => this.fx.add({ kind: 'text', text, x: hx + h * 0.2, y: hy - h * 0.12, vy: -48, vx: 16, size: h * 0.13, life: 1200, ...o });
    switch (this.act.fx) {
      case 'zzz':
        say('Z', { size: h * 0.16, color: '#dfe6ff' });
        say('z', { size: h * 0.11, x: hx + h * 0.34, y: hy - h * 0.2, life: 1500, color: '#dfe6ff' });
        break;
      case 'laugh': say('חחח', { color: '#fff' }); break;
      case 'shock': say('מה?!', { color: '#ffd34d' }); break;
      case 'yum': this.fx.burst('drop', hx, hy + h * 0.1, 3, { color: '#f07b2e', size: 9, speed: 90, up: 60 }); break;
      case 'crumbs': this.fx.burst('crumb', hx, hy + h * 0.1, 5, { size: 8, speed: 90, up: 80, g: 520 }); break;
      case 'bubbles':
        if (Math.random() < 0.45) this.fx.add({ kind: 'bubble', x: hx + (Math.random() - 0.3) * 70, y: hy, vy: -70, vx: (Math.random() - 0.5) * 50, size: 8 + Math.random() * 14, life: 1100 });
        break;
      case 'waves': this.fx.add({ kind: 'wave', x: this.x - h * 0.2, y: this.y - h * 0.8, size: 20, life: 700 }); break;
      case 'notes': say(Math.random() < 0.5 ? '♪' : '♫', { color: '#ffd34d', size: h * 0.17 }); break;
      case 'splash': this.fx.burst('drop', this.x, this.y - h * 0.05, 6, { size: 13, speed: 130, up: 120, g: 520, flat: 0.5 }); break;
      case 'steam': this.fx.add({ kind: 'puff', x: hx + h * 0.12, y: hy + h * 0.12, vy: -60, size: 9, life: 800 }); break;
      case 'flash': this.fx.burst('star', hx, hy, 4, { color: '#fff', size: 11, speed: 150, g: 0 }); break;
      case 'keys': this.fx.burst('crumb', hx + h * 0.1, hy + h * 0.25, 3, { color: '#fff', size: 9, speed: 110, up: 90, g: 420 }); break;
      case 'knock': this.fx.add({ kind: 'text', text: 'טוק', x: hx + h * 0.36, y: hy, vy: -60, vx: 40, size: h * 0.11, life: 600 }); break;
      case 'wobble': this.fx.add({ kind: 'drop', x: hx - h * 0.16, y: hy - h * 0.1, vx: -60, vy: -60, g: 420, size: 12, life: 600 }); break;
      case 'effort': this.fx.add({ kind: 'drop', x: hx - h * 0.1, y: hy - h * 0.12, vx: -70, vy: -80, g: 420, size: 13, life: 650 }); break;
      case 'speed': for (const d of [0.1, 0.3, 0.5]) this.fx.add({ kind: 'dash', x: this.x - h * 0.42, y: this.y - h * d - 20, r: Math.PI / 2, vx: -150, size: 14, life: 380, color: 'rgba(255,255,255,.85)' }); break;
      case 'sun': say('אהה', { color: '#ffe9a8', size: h * 0.11 }); break;
      case 'idea': say('!', { color: '#ffd34d', size: h * 0.2 }); break;
    }
  }

  // ---------- drawing

  #frame() {
    const set = SPRITES[this.place];
    const core = (i) => [set.core, i];
    let pick;
    switch (this.state) {
      case 'held': pick = core(CORE.dangle[Math.floor(this.t / 170) % 2]); break;
      case 'fall': pick = core(CORE.dangle[1]); break;
      case 'landed': pick = core(CORE.land); break;
      case 'hop': pick = core(this.hopMs ? CORE.happy : CORE.land); break;
      case 'walk': pick = core(CORE.walk[Math.floor(this.t / 190) % 2]); break;
      case 'happy': pick = core(CORE.happy); break;
      case 'confused': pick = core(CORE.confused); break;
      case 'act': pick = [set[this.act.sheet], this.act.f[this.beat]]; break;
      default: pick = core(CORE.idle);
    }
    this.sheet = pick[0];
    return ATLAS[pick[0]][pick[1]];
  }

  drawShadow(ctx) {
    const h = this.map.hero;
    const lie = this.act?.lie && this.state === 'act';
    const k = 1 - Math.min(0.5, this.lift / (h * 0.7));
    ctx.save();
    ctx.translate(this.x, this.y + (lie ? h * 0.22 : 0));
    ctx.scale(1, 0.42);
    const r = h * (lie ? 0.36 : 0.27) * k;
    const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    g.addColorStop(0, `rgba(20,16,50,${0.5 * k})`);
    g.addColorStop(0.65, `rgba(20,16,50,${0.28 * k})`);
    g.addColorStop(1, 'rgba(20,16,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  draw(ctx, images) {
    const [x, y, w, h, ax, ay] = this.#frame();
    const img = images[this.sheet];
    if (!img) return;
    const lie = this.act?.lie && this.state === 'act';
    const [cx, cy] = lie ? [w / 2, h / 2] : [ax, ay];
    const breathe = this.state === 'act' || this.state === 'idle' || this.state === 'confused' ? Math.sin(this.t / 330) * 0.012 : 0;
    const wave = this.squash > 0.02 ? Math.sin((1 - this.squash) * 9) * this.squash * 0.1 - this.squash * 0.05 : -this.squash * 0.1;
    const sy = 1 + breathe + wave;
    const k = this.scale;
    ctx.save();
    ctx.translate(this.x, this.y - this.lift);
    if (this.angle) {
      // swing around the collar, not around the feet
      const pivot = -this.map.hero * 0.74;
      ctx.translate(0, pivot);
      ctx.rotate(this.angle);
      ctx.translate(0, -pivot);
    }
    ctx.scale(k * this.flip * (2 - sy), k * sy);
    ctx.drawImage(img, x, y, w, h, -cx, -cy, w, h);
    ctx.restore();
  }
}
