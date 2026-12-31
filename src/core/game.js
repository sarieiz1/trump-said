import { MODES, PLACES, RULES, TIMING, windowFor } from '../config.js';
import { createDeck } from './deck.js';
import { createRng } from './rng.js';

/**
 * The rules, with no drawing, sound or input. Call `update(dt, isInShelter)` every frame; while the
 * game is paused simply do not call it. Phases:
 *   wait -> enter (bubble opens) -> window (clock runs) -> result -> wait | travel | over
 */
export class Game {
  constructor(modeId, { rng = createRng(), on = () => {} } = {}) {
    this.mode = MODES[modeId];
    this.rng = rng;
    this.on = on;
    this.deck = createDeck(rng, RULES.recentMemory);
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.sanity = RULES.sanity;
    this.round = 0;
    this.cycle = 0;
    this.placeIndex = 0;
    this.placeScore = 0;
    this.elapsed = 0;
    this.current = null;
    this.#enter('wait', TIMING.firstDelay);
  }

  get place() {
    return PLACES[this.placeIndex];
  }

  /** Share of the response time left, 1 to 0. The hidden grace is not shown. */
  get timeLeft() {
    if (this.phase === 'enter') return 1;
    if (this.phase !== 'window') return 0;
    return Math.max(0, 1 - this.t / this.window);
  }

  #enter(phase, length) {
    this.phase = phase;
    this.length = length;
    this.t = 0;
  }

  update(dt, isInShelter) {
    if (this.phase === 'over') return;
    this.elapsed += dt;
    this.t += dt;
    if (this.t < this.length) return;
    // One phase change per frame: a slow frame can only make the game kinder, never skip time.
    switch (this.phase) {
      case 'wait':
        return this.#announce();
      case 'enter':
        this.#enter('window', this.window + TIMING.deadlineGrace);
        return this.on('window', { ms: this.window });
      case 'window':
        return this.#judge(isInShelter);
      case 'result':
        return this.#next();
      case 'travel':
        this.#enter('wait', TIMING.firstDelay);
        return this.on('arrive', { place: this.place });
    }
  }

  #announce() {
    this.current = this.deck.draw();
    this.window = windowFor(this.mode, this.round, this.cycle, this.current.text);
    this.#enter('enter', TIMING.bubbleIn);
    this.on('announce', { ...this.current, round: this.round });
  }

  #judge(isInShelter) {
    const ok = isInShelter === (this.current.category === 'shelter');
    this.round += 1;
    let recovered = false;
    if (ok) {
      this.score += 1;
      this.placeScore += 1;
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const every = this.mode.recoverAfter;
      if (every && this.streak % every === 0 && this.sanity < RULES.sanity) {
        this.sanity += 1;
        recovered = true;
      }
    } else {
      this.streak = 0;
      this.sanity -= 1;
    }
    this.#enter('result', TIMING.result);
    this.on('result', { ok, recovered, category: this.current.category, score: this.score, sanity: this.sanity });
  }

  #next() {
    if (this.sanity <= 0) {
      this.phase = 'over';
      return this.on('over', { score: this.score, bestStreak: this.bestStreak, ms: this.elapsed });
    }
    if (this.placeScore >= RULES.successesPerPlace) {
      this.placeScore = 0;
      this.placeIndex += 1;
      if (this.placeIndex === PLACES.length) {
        this.placeIndex = 0;
        this.cycle += 1;
      }
      this.#enter('travel', TIMING.travel);
      return this.on('travel', { place: this.place, cycle: this.cycle });
    }
    this.#enter('wait', this.rng.range(TIMING.gapMin, TIMING.gapMax));
    this.on('clear', {});
  }
}
