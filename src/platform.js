import { BRAND } from './config.js';

const key = (k) => `${BRAND.storagePrefix}:${k}`;

/** localStorage can be blocked in some in-app browsers; the game must still run. */
export const store = {
  get(k, fallback) {
    try {
      const v = localStorage.getItem(key(k));
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(key(k), JSON.stringify(v));
    } catch { /* private mode */ }
  },
};

/** Best result per mode. An online board could replace this object later. */
export const records = {
  best: (mode) => store.get(`best:${mode}`, 0),
  submit(mode, score) {
    const isNew = score > this.best(mode);
    if (isNew) store.set(`best:${mode}`, score);
    return isNew;
  },
};

/** Returns 'shared', 'copied', 'cancelled' or 'failed'. */
export async function shareResult({ text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title: BRAND.title, text, url });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  const full = `${text}\n${url}`;
  try {
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch { /* fall through to the old way */ }
  const area = document.createElement('textarea');
  area.value = full;
  area.style.cssText = 'position:fixed;opacity:0';
  document.body.append(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch { /* not supported */ }
  area.remove();
  return ok ? 'copied' : 'failed';
}

export const haptic = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch { /* not allowed */ }
};
