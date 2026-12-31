// All sounds are synthesised here at run time: original, no recordings, no licences.
// Nothing resembles a siren or an official alert, and nothing depends on the category.

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

export class Audio {
  constructor({ muted = false, music = true } = {}) {
    this.muted = muted;
    this.musicOn = music;
    this.ctx = null;
  }

  /** Must be called from a tap or click. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      const limit = c.createDynamicsCompressor();
      this.master.connect(limit).connect(c.destination);
      this.fx = c.createGain();
      this.fx.gain.value = 0.8;
      this.fx.connect(this.master);
      this.bus = c.createGain();
      this.bus.gain.value = 0.16;
      this.bus.connect(this.master);
      const len = c.sampleRate;
      this.noiseBuffer = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02);
  }

  setMusic(on) {
    this.musicOn = on;
    if (!on) this.stopMusic();
  }

  suspend() {
    this.stopTalk?.();
    this.ctx?.suspend().catch(() => {});
  }

  get ready() {
    return this.ctx && this.ctx.state === 'running' && !this.muted;
  }

  tone({ f, to = f, at = 0, ms = 120, type = 'sine', v = 0.2, out = this.fx, attack = 6 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + ms / 1000);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + attack / 1000);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + ms / 1000 + 0.03);
  }

  noise({ at = 0, ms = 100, f = 1200, q = 1, v = 0.2, type = 'bandpass', to = f, out = this.fx }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + at;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    n.connect(b).connect(g).connect(out);
    n.start(t, Math.random() * 0.8, ms / 1000 + 0.02);
  }

  /** Made-up mumbling: a buzzy voice through two moving formants. Not an imitation of anyone. */
  talk(ms) {
    if (!this.ready) return;
    this.stopTalk?.();
    const c = this.ctx;
    const t0 = c.currentTime + 0.06;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    const g = c.createGain();
    g.gain.value = 0;
    const f1 = c.createBiquadFilter();
    const f2 = c.createBiquadFilter();
    f1.type = f2.type = 'bandpass';
    f1.Q.value = 5;
    f2.Q.value = 8;
    const mix = c.createGain();
    mix.gain.value = 0.62;
    o.connect(f1).connect(g);
    o.connect(f2).connect(g);
    g.connect(mix).connect(this.fx);
    const vowels = [[700, 1150], [420, 1900], [500, 900], [330, 800], [560, 1700]];
    let t = t0;
    const end = t0 + ms / 1000;
    let base = 128 + Math.random() * 26;
    while (t < end) {
      const len = 0.085 + Math.random() * 0.11;
      const [a, b] = vowels[Math.floor(Math.random() * vowels.length)];
      f1.frequency.setTargetAtTime(a, t, 0.018);
      f2.frequency.setTargetAtTime(b, t, 0.018);
      base += (Math.random() - 0.52) * 22;
      base = Math.min(185, Math.max(104, base));
      o.frequency.setTargetAtTime(base, t, 0.02);
      g.gain.setTargetAtTime(0.5, t, 0.012);
      g.gain.setTargetAtTime(0, t + len * 0.72, 0.016);
      t += len + (Math.random() < 0.14 ? 0.09 : 0);
    }
    o.start(t0);
    o.stop(end + 0.1);
    this.stopTalk = () => {
      try {
        g.gain.cancelScheduledValues(0);
        g.gain.setTargetAtTime(0, c.currentTime, 0.02);
        o.stop(c.currentTime + 0.1);
      } catch { /* already stopped */ }
      this.stopTalk = null;
    };
  }

  play(name) {
    if (!this.ready) return;
    const r = Math.random();
    const T = (o) => this.tone(o);
    const N = (o) => this.noise(o);
    switch (name) {
      case 'flash': // toy-xylophone news jingle
        [79, 79, 84, 81].forEach((n, i) => {
          T({ f: NOTE(n), at: i * 0.075, ms: 190, type: 'triangle', v: 0.22 });
          T({ f: NOTE(n + 12), at: i * 0.075, ms: 90, v: 0.07 });
        });
        break;
      case 'grab':
        T({ f: 360, to: 860, ms: 130, type: 'triangle', v: 0.26 });
        T({ f: 860, to: 700, at: 0.12, ms: 80, type: 'triangle', v: 0.12 });
        break;
      case 'drop':
        T({ f: 210, to: 70, ms: 130, v: 0.42 });
        N({ f: 500, ms: 70, v: 0.16 });
        break;
      case 'ok':
        [76, 83].forEach((n, i) => T({ f: NOTE(n), at: i * 0.08, ms: 240, type: 'triangle', v: 0.22 }));
        break;
      case 'recover':
        [72, 76, 79, 84].forEach((n, i) => T({ f: NOTE(n), at: i * 0.07, ms: 260, type: 'triangle', v: 0.2 }));
        break;
      case 'bad': // sad little trombone, two notes
        T({ f: 233, to: 220, ms: 240, type: 'sawtooth', v: 0.1 });
        T({ f: 185, to: 138, at: 0.22, ms: 420, type: 'sawtooth', v: 0.11 });
        break;
      case 'over':
        [67, 66, 65, 60].forEach((n, i) => T({ f: NOTE(n - 7), at: i * 0.24, ms: i === 3 ? 700 : 260, type: 'sawtooth', v: 0.09 }));
        break;
      case 'travel':
        [60, 64, 67, 72, 76].forEach((n, i) => T({ f: NOTE(n), at: i * 0.07, ms: 200, type: 'square', v: 0.06 }));
        N({ f: 400, to: 3000, ms: 420, v: 0.1 });
        break;
      case 'tap': T({ f: 620, to: 760, ms: 70, type: 'triangle', v: 0.18 }); break;
      case 'record':
        [72, 76, 79, 76, 79, 84].forEach((n, i) => T({ f: NOTE(n), at: i * 0.09, ms: 240, type: 'triangle', v: 0.18 }));
        break;
      // small noises of the activities
      case 'paper': N({ f: 3200, to: 1500, ms: 170, v: 0.1 }); break;
      case 'slurp': N({ f: 700, to: 2600, ms: 260, q: 6, v: 0.2 }); break;
      case 'brush': N({ f: r < 0.5 ? 2600 : 3300, ms: 110, q: 2, v: 0.06 }); break;
      case 'snore': N({ f: 180, to: 320, ms: 620, q: 4, v: 0.34 }); T({ f: 82, to: 96, ms: 560, type: 'sawtooth', v: 0.035, attack: 160 }); break;
      case 'crunch': [0, 0.06, 0.13].forEach((at) => N({ at, f: 1900 + r * 900, ms: 45, q: 1.4, v: 0.16 })); break;
      case 'giggle': [0, 0.11, 0.21].forEach((at, i) => T({ at, f: 330 - i * 24, to: 390 - i * 24, ms: 85, type: 'triangle', v: 0.13 })); break;
      case 'static': N({ f: 2400, ms: 330, q: 0.7, v: 0.045 }); T({ f: 900, to: 1500, ms: 240, v: 0.03 }); break;
      case 'keys': [0, 0.07, 0.12, 0.2].forEach((at) => N({ at, f: 2700, ms: 26, q: 3, v: 0.15 })); break;
      case 'sip': N({ f: 1300, to: 2400, ms: 220, q: 7, v: 0.14 }); break;
      case 'chart': T({ f: 520, to: 700, ms: 90, type: 'square', v: 0.035 }); break;
      case 'copy': T({ f: 240, to: 420, ms: 420, type: 'sawtooth', v: 0.035 }); N({ f: 900, to: 1700, ms: 420, v: 0.05 }); break;
      case 'knock': [0, 0.14].forEach((at) => T({ at, f: 170, to: 95, ms: 85, v: 0.34 })); break;
      case 'cans': [0, 0.08].forEach((at, i) => T({ at, f: 1250 + i * 310, ms: 110, type: 'triangle', v: 0.07 })); break;
      case 'wheels': N({ f: 800, to: 1500, ms: 340, q: 3, v: 0.09 }); break;
      case 'beep': T({ f: 1180, ms: 90, type: 'square', v: 0.05 }); break;
      case 'clap': [0, 0.17].forEach((at) => N({ at, f: 1500, ms: 60, v: 0.2 })); break;
      case 'shutter': N({ f: 3800, ms: 35, v: 0.17 }); N({ at: 0.06, f: 2700, ms: 45, v: 0.13 }); break;
      case 'splash': N({ f: 900, to: 420, ms: 330, v: 0.16 }); break;
      case 'ding': T({ f: 1560, ms: 420, v: 0.1 }); break;
    }
  }

  // ---------- a light original loop, a different key for every place

  startMusic(place) {
    this.stopMusic();
    if (!this.ctx || !this.musicOn) return;
    const [root, bpm] = { home: [57, 104], work: [55, 112], market: [58, 116], wedding: [62, 128], vacation: [60, 108] }[place] ?? [57, 100];
    const scale = place === 'wedding' ? [0, 1, 4, 5, 7, 8, 10, 12] : [0, 2, 3, 5, 7, 9, 10, 12];
    const tune = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 4, 3, 4, 5, 3, 4, 2, 0, 2, 1, 2, 3, 1, 0, -1, 0, -1];
    const bass = [0, 0, 5, 7];
    const beat = 60 / bpm / 2;
    let step = 0;
    let at = this.ctx.currentTime + 0.1;
    const tick = () => {
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (at < now) at = now + 0.05;
      while (at < now + 0.4) {
        const d = at - now;
        const s = step % 32;
        const n = tune[s];
        if (n >= 0) this.tone({ f: NOTE(root + 12 + scale[n]), at: d, ms: 210, type: 'triangle', v: 0.42, out: this.bus });
        if (s % 4 === 0) this.tone({ f: NOTE(root - 12 + bass[Math.floor(s / 8)]), at: d, ms: 300, v: 0.75, out: this.bus });
        if (s % 4 === 2) this.tone({ f: NOTE(root + scale[2] + bass[Math.floor(s / 8)]), at: d, ms: 90, type: 'square', v: 0.09, out: this.bus });
        if (s % 2 === 1) this.noise({ at: d, f: 7200, ms: 28, v: 0.2, type: 'highpass', out: this.bus });
        step += 1;
        at += beat;
      }
    };
    tick();
    this.loop = setInterval(tick, 120);
  }

  stopMusic() {
    clearInterval(this.loop);
    this.loop = null;
  }
}
