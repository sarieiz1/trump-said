import { BRAND } from './config.js';

// Anonymous visit counting with GoatCounter: no cookies, no names, nothing kept on the device.
// Only the published address counts, so local runs and automated browsers never change the numbers.
const on = BRAND.counter && location.href.startsWith(BRAND.url) && !navigator.webdriver;

function send(data) {
  if (!on) return;
  try {
    const q = new URLSearchParams({ ...data, s: window.screen.width, rnd: Math.random().toString(36).slice(2, 8) });
    // Whatever happens to this request (blocked, offline), the game never waits for it.
    fetch(`${BRAND.counter}?${q}`, { mode: 'no-cors', keepalive: true, credentials: 'omit' }).catch(() => {});
  } catch { /* old browser */ }
}

export const countVisit = () => send({ p: '/', t: BRAND.title, r: document.referrer });

/** `ns` counts every occurrence, so three games by one player are three games. */
const countEvent = (path, title) => send({ p: path, t: title, e: true, ns: true });

export const countStart = (mode) => countEvent(`start-${mode.id}`, `התחלה: ${mode.name}`);
export const countShare = () => countEvent('share', 'לחיצה על שיתוף');
export function countEnd(mode, score) {
  const from = Math.floor(score / 10) * 10;
  const range = score >= 100 ? '100+' : `${from}-${from + 9}`;
  countEvent(`end-${mode.id}-${range}`, `סיום: ${mode.name}, ${range} הכרזות`);
}
