import { ATLAS } from '../data/atlas.js';

const F = { open: 0, purse: 1, point: 2, spread: 3, wait: 4, nod: 5 };

/**
 * The announcer. His gestures come from Math.random and never see the category, so they cannot
 * give the answer away.
 */
export class Announcer {
  constructor() {
    this.frame = F.wait;
    this.t = 0;
    this.talkLeft = 0;
    this.next = 0;
    this.pop = 0;
    this.mouth = 0;
  }

  speak(ms) {
    this.talkLeft = ms;
    this.next = 0;
    this.pop = 1;
    this.gesture = [F.open, F.point, F.spread][Math.floor(Math.random() * 3)];
  }

  update(dt) {
    this.t += dt;
    this.pop = Math.max(0, this.pop - dt / 260);
    this.mouth = Math.max(0, this.mouth - dt / 110);
    this.next -= dt;
    if (this.talkLeft > 0) {
      this.talkLeft -= dt;
      if (this.next <= 0) {
        this.next = 95 + Math.random() * 95;
        this.beat = (this.beat ?? 0) + 1;
        if (this.beat % 7 === 0) this.gesture = [F.open, F.point, F.spread][Math.floor(Math.random() * 3)];
        this.frame = this.gesture === F.open && this.beat % 2 ? F.purse : this.gesture;
        this.mouth = 1;
      }
      if (this.talkLeft <= 0) this.next = 0;
    } else if (this.next <= 0) {
      this.frame = Math.random() < 0.72 ? F.wait : F.nod;
      this.next = this.frame === F.nod ? 700 : 1100 + Math.random() * 1600;
    }
  }

  draw(ctx, img, box) {
    const [x, y, w, h, ax, ay] = ATLAS.trump[this.frame];
    const k = box.h / 463;
    const nod = this.frame === F.nod ? Math.sin(this.t / 110) * 0.012 : 0;
    const sy = 1 + Math.sin(this.t / 620) * 0.006 + this.mouth * 0.014 + Math.sin(this.pop * Math.PI) * 0.07 + nod;
    ctx.save();
    ctx.translate(box.x, box.y + 2);
    ctx.transform(1, 0, Math.sin(this.t / 900) * 0.012, 1, 0, 0);
    ctx.scale(k * (2 - sy), k * sy);
    ctx.drawImage(img, x, y, w, h, -ax, -ay, w, h);
    ctx.restore();
  }
}
