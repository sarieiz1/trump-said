// Every tunable number and every branding string lives here.

export const BRAND = {
  title: 'טראמפ אמר',
  slogan: 'הוא מכריז, אתם גוררים.',
  creditLabel: 'רעיון ויצירה:',
  creator: 'שרי אייזנבך',
  disclaimer: 'משחק סאטירי, ההכרזות מומצאות. במציאות פועלים לפי הנחיות פיקוד העורף בלבד.',
  storagePrefix: 'trump-said',
  url: 'https://sarieiz1.github.io/trump-said/',
  counter: 'https://trump-said.goatcounter.com/count', // empty string turns counting off
};

// All times are in milliseconds. The values were chosen with tools/simulate.js (see docs/BALANCE.md).
export const TIMING = {
  firstDelay: 1100, // quiet moment before the first announcement
  bubbleIn: 220, // the clock never starts before the text is fully readable
  perCharAfter: 18, // characters above this length earn extra reading time
  perCharMs: 28,
  deadlineGrace: 130, // forgiveness after the bar looks empty
  result: 620, // reaction to success or mistake
  gapMin: 180, // pause before the next announcement, random between the two
  gapMax: 620,
  travel: 2300, // curtain between places; the clock is stopped
};

export const MODES = {
  regular: {
    id: 'regular',
    name: 'משחק רגיל',
    hint: false,
    windowStart: 4000,
    windowFloor: 1350,
    decay: 14, // rounds until most of the speed-up has happened
    cycleFactor: 0.9, // the floor of each further cycle through the places
    recoverAfter: 0, // no recovery
  },
  kids: {
    id: 'kids',
    name: 'גרסת ילדים',
    hint: true,
    windowStart: 6000,
    windowFloor: 2100,
    decay: 22,
    cycleFactor: 0.94,
    recoverAfter: 10, // a streak this long gives back one third of sanity
  },
};

export const RULES = {
  sanity: 3,
  successesPerPlace: 10,
  recentMemory: 12, // announcements that may not come back yet
};

export const DRAG = {
  hitPadTouch: 26, // css px added around the character
  hitPadMouse: 12,
  lift: 16, // how high the feet hang above the shadow
  follow: 26, // spring speed towards the finger
  minHit: 72, // the grab area is never smaller than this
};

export const PLACES = ['home', 'work', 'market', 'wedding', 'vacation'];

/** Response window for a round. `round` counts announcements from 0, `cycle` counts full tours. */
export function windowFor(mode, round, cycle, text) {
  const floor = mode.windowFloor * Math.pow(mode.cycleFactor, cycle);
  const base = floor + (mode.windowStart - floor) * Math.exp(-round / mode.decay);
  const extra = Math.max(0, text.length - TIMING.perCharAfter) * TIMING.perCharMs;
  return Math.round(base + extra);
}
