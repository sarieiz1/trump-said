/** Small canvas particles, in picture coordinates. All of them are decoration only. */
export class Effects {
  constructor() {
    this.list = [];
  }

  add(p) {
    if (this.list.length < 90) this.list.push({ t: 0, life: 900, vx: 0, vy: 0, g: 0, r: 0, vr: 0, size: 16, ...p });
  }

  burst(kind, x, y, n, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random();
      const v = (opt.speed ?? 170) * (0.6 + Math.random() * 0.7);
      this.add({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (opt.flat ?? 1) - (opt.up ?? 0),
        g: opt.g ?? 300, life: 500 + Math.random() * 350, size: opt.size ?? 13, vr: (Math.random() - 0.5) * 8, color: opt.color,
      });
    }
  }

  update(dt) {
    const s = dt / 1000;
    this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) {
      p.vy += p.g * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.r += p.vr * s;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = p.t / p.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      SHAPES[p.kind](ctx, p, k);
      ctx.restore();
    }
  }
}

function text(ctx, p, k, font = 'Fredoka') {
  const pop = Math.min(1, k * 7);
  ctx.scale(pop, pop);
  ctx.font = `700 ${p.size}px ${font}`;
  ctx.direction = /[א-ת]/.test(p.text) ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = p.size * 0.26;
  ctx.strokeStyle = p.outline ?? '#1b2150';
  ctx.fillStyle = p.color ?? '#fff';
  ctx.strokeText(p.text, 0, 0);
  ctx.fillText(p.text, 0, 0);
}

const SHAPES = {
  text,
  star(ctx, p) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? p.size * 0.45 : p.size;
      ctx.lineTo(Math.cos((i * Math.PI) / 5 - Math.PI / 2) * r, Math.sin((i * Math.PI) / 5 - Math.PI / 2) * r);
    }
    ctx.closePath();
    ctx.fillStyle = p.color ?? '#ffd34d';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#c9851b';
    ctx.stroke();
  },
  puff(ctx, p, k) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.arc(0, 0, p.size * (0.6 + k), 0, 7);
    ctx.fill();
  },
  bubble(ctx, p, k) {
    const r = p.size * (0.5 + k * 0.6);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.strokeStyle = 'rgba(120,190,220,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-r * 0.35, -r * 0.35, r * 0.22, 0, 7);
    ctx.fill();
  },
  crumb(ctx, p) {
    ctx.fillStyle = p.color ?? '#f2b53c';
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
  },
  drop(ctx, p) {
    ctx.fillStyle = p.color ?? '#7fd4f5';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 0.42, p.size * 0.7, 0, 0, 7);
    ctx.fill();
  },
  dash(ctx, p) {
    ctx.strokeStyle = p.color ?? '#ffd34d';
    ctx.lineWidth = p.size * 0.42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -p.size);
    ctx.lineTo(0, p.size);
    ctx.stroke();
  },
  wave(ctx, p, k) {
    ctx.strokeStyle = `rgba(27,33,80,${0.7 * (1 - k)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, p.size * (0.6 + k * 1.8), -2.6, -1.3);
    ctx.stroke();
  },
};
