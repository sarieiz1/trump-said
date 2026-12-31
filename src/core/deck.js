import { ANNOUNCEMENTS } from '../announcements.js';

/**
 * Picks announcements. The category is a plain coin toss each time: any streak can happen, so
 * nothing about the order gives the answer away. Only the wording avoids recent repeats.
 */
export function createDeck(rng, memory, data = ANNOUNCEMENTS) {
  const recent = [];
  return {
    draw() {
      const category = rng.next() < 0.5 ? 'shelter' : 'outside';
      const fresh = data[category].filter((t) => !recent.includes(t));
      const text = rng.pick(fresh.length ? fresh : data[category]);
      recent.push(text);
      if (recent.length > memory * 2) recent.shift();
      return { category, text };
    },
  };
}
