import { lineAt } from '../core/geometry.js';
import { ATLAS } from '../data/atlas.js';
import { SCENES } from '../data/scenes.js';
import { computeLayout } from './layout.js';

/** Owns the canvas and draws one frame: backdrop, place, man, effects, announcer. */
export class Stage {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.assets = assets;
    this.shake = 0;
  }

  resize(place) {
    const css = getComputedStyle(document.documentElement);
    const inset = (n) => parseFloat(css.getPropertyValue(`--safe-${n}`)) || 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const wide = w > h * 1.05;
    this.wide = wide;
    this.place = place;
    this.map = SCENES[place][wide ? 'landscape' : 'portrait'];
    this.layout = computeLayout(w, h, { top: inset('top'), left: inset('left'), right: inset('right') }, this.map);
    this.dpr = Math.min(window.devicePixelRatio || 1, w * h > 700000 ? 2 : 2.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.still = null;
    return this.layout;
  }

  toPicture(x, y) {
    const { ox, oy, scale } = this.layout;
    return [(x - ox) / scale, (y - oy) / scale];
  }

  /** Everything that does not move is painted once per size. */
  #paintStill() {
    const { layout: L, map } = this;
    const bg = this.assets.images[`bg-${this.place}-${this.wide ? 'landscape' : 'portrait'}`];
    if (!bg) return null;
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d', { alpha: false });
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#151a44';
    ctx.fillRect(0, 0, L.w, L.h);
    const { card } = L;
    // surroundings of the card take the colours of the place
    if (card.w < L.scene.w - 1 || card.h < L.scene.h - 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(L.scene.x, L.scene.y, L.scene.w, L.scene.h);
      ctx.clip();
      const tiny = document.createElement('canvas'); // a tiny copy stretched back up is a blur every browser has
      tiny.width = tiny.height = 14;
      tiny.getContext('2d').drawImage(bg, 0, 0, 14, 14);
      ctx.drawImage(tiny, 1, 1, 12, 12, L.scene.x, L.scene.y, L.scene.w, L.scene.h);
      ctx.fillStyle = 'rgba(16,18,54,.5)';
      ctx.fillRect(L.scene.x, L.scene.y, L.scene.w, L.scene.h);
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(card.x, card.y, card.w, card.h);
    ctx.clip();
    ctx.translate(L.ox, L.oy);
    ctx.scale(L.scale, L.scale);
    ctx.drawImage(bg, 0, 0, map.size[0], map.size[1]);
    this.#sign(ctx);
    ctx.restore();
    // announcer's corner
    const curtain = this.assets.images.curtain;
    const P = L.panel;
    ctx.save();
    ctx.beginPath();
    ctx.rect(P.x, P.y, P.w, P.h);
    ctx.clip();
    if (curtain) {
      const k = Math.max(P.w / curtain.width, P.h / curtain.height / 0.93);
      ctx.drawImage(curtain, P.x, P.y + P.h - curtain.height * k * 0.985, curtain.width * k, curtain.height * k);
    }
    ctx.restore();
    const g = L.wide ? ctx.createLinearGradient(P.w, 0, P.w + 14, 0) : ctx.createLinearGradient(0, P.h, 0, P.h + 14);
    g.addColorStop(0, 'rgba(12,14,44,.5)');
    g.addColorStop(1, 'rgba(12,14,44,0)');
    ctx.fillStyle = g;
    if (L.wide) ctx.fillRect(P.w, 0, 14, L.h);
    else ctx.fillRect(0, P.h, L.w, 14);
    return c;
  }

  #sign(ctx) {
    const [x, y, size] = this.map.sign;
    const text = SCENES[this.place].sign;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(1, -0.5, 0, 1, 0, 0); // lies on the wall
    ctx.font = `800 ${text.length > 5 ? size * 0.6 : size}px Rubik`;
    ctx.fillStyle = '#23263a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(text, 0, size * 0.06);
    ctx.restore();
  }

  draw({ actor, effects, announcer, time }) {
    const { ctx, layout: L, dpr } = this;
    this.still ??= this.#paintStill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.still) {
      ctx.fillStyle = '#151a44';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    ctx.drawImage(this.still, 0, 0);
    const toWorld = () => ctx.setTransform(dpr * L.scale, 0, 0, dpr * L.scale, dpr * L.ox, dpr * L.oy);
    if (actor) {
      toWorld();
      this.#people(ctx, time);
      if (actor.held) this.#edge(ctx, actor, time);
      actor.drawShadow(ctx);
      if (!actor.held) actor.draw(ctx, this.assets.images);
    }
    if (announcer && this.assets.images.trump) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(L.panel.x, L.panel.y, L.panel.w, L.panel.h);
      ctx.clip();
      announcer.draw(ctx, this.assets.images.trump, L.trump);
      ctx.restore();
    }
    toWorld();
    if (actor?.held) actor.draw(ctx, this.assets.images);
    effects.draw(ctx);
  }

  /** Guests, clerks and dancers: always behind the man, never in his way. */
  #people(ctx, time) {
    const k = (this.map.hero * 0.84) / 480;
    this.map.people.forEach(([sheet, frame, px, py, move, part = 1], i) => {
      const img = this.assets.images[sheet];
      if (!img) return;
      const [x, y, w, h, ax, ay] = ATLAS[sheet][frame];
      const t = time / 1000 + i * 0.7;
      const dance = move === 'dance';
      const hop = dance ? Math.abs(Math.sin(t * 4.6)) * 12 : 0;
      const tilt = dance ? Math.sin(t * 4.6) * 0.07 : Math.sin(t * 1.3) * 0.012;
      const sy = 1 + Math.sin(t * (dance ? 9.2 : 2.1)) * (dance ? 0.02 : 0.01);
      ctx.save();
      ctx.translate(px, py);
      if (part === 1) {
        ctx.fillStyle = 'rgba(20,16,50,.24)';
        ctx.beginPath();
        ctx.ellipse(0, 0, w * k * 0.4, w * k * 0.15, 0, 0, 7);
        ctx.fill();
      }
      ctx.translate(0, -hop);
      ctx.rotate(tilt);
      ctx.scale(k * (2 - sy), k * sy);
      ctx.drawImage(img, x, y, w, h * part, -ax, -ay, w, h * part);
      ctx.restore();
    });
  }

  /** While dragging, a plain white line shows where the shelter begins. Same in every round. */
  #edge(ctx, actor, time) {
    const { top } = this.map;
    const inside = actor.inShelter;
    const { x0, x1, y1 } = this.view;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, lineAt(top, x0));
    for (const [x, y] of top) if (x > x0 && x < x1) ctx.lineTo(x, y);
    ctx.lineTo(x1, lineAt(top, x1));
    ctx.save();
    ctx.lineTo(x1, inside ? y1 : this.view.y0);
    ctx.lineTo(x0, inside ? y1 : this.view.y0);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,255,255,${0.09 + Math.sin(time / 180) * 0.02})`;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(x0, lineAt(top, x0));
    for (const [x, y] of top) if (x > x0 && x < x1) ctx.lineTo(x, y);
    ctx.lineTo(x1, lineAt(top, x1));
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([22, 16]);
    ctx.lineDashOffset = -time / 40;
    ctx.stroke();
    ctx.restore();
  }

  get view() {
    return this.layout.view;
  }

  /** Extra catch area so the man is easy to grab on any screen. */
  pad(touch, cfg, hero) {
    const { scale } = this.layout;
    const size = hero * 0.5 * scale;
    return Math.max(touch ? cfg.hitPadTouch : cfg.hitPadMouse, (cfg.minHit - size) / 2) / scale;
  }
}
