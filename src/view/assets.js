import { SPRITES } from '../data/scenes.js';

/** Loads pictures once and keeps them. A failed picture is retried on the next request. */
export class Assets {
  constructor() {
    this.images = {};
    this.jobs = new Map();
  }

  load(key, url) {
    if (this.images[key]) return Promise.resolve(this.images[key]);
    if (!this.jobs.has(key)) {
      const job = new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => resolve((this.images[key] = img)));
        img.onerror = () => {
          this.jobs.delete(key);
          reject(new Error(`missing ${url}`));
        };
        img.src = url;
      });
      this.jobs.set(key, job);
    }
    return this.jobs.get(key);
  }

  sprite(name) {
    return this.load(name, `assets/sprites/${name}.webp`);
  }

  place(id, wide) {
    const { core, act, shelter } = SPRITES[id];
    const o = wide ? 'landscape' : 'portrait';
    return Promise.all([this.load(`bg-${id}-${o}`, `assets/places/${id}-${o}.webp`), ...[core, act, shelter].map((s) => this.sprite(s))]);
  }

  hasPlace(id, wide) {
    const { core, act, shelter } = SPRITES[id];
    return [`bg-${id}-${wide ? 'landscape' : 'portrait'}`, core, act, shelter].every((k) => this.images[k]);
  }
}
