import { clamp } from '../core/geometry.js';

/**
 * Splits the screen. Upright: announcer above, place below. Wide: announcer in a side panel.
 * The picture may lose its lower part (empty shelter floor) and a little of its sides, never more.
 */
export function computeLayout(w, h, safe, map) {
  const wide = w > h * 1.05;
  const [iw, ih] = map.size;
  const out = { w, h, wide, safe };
  const bar = 48;
  if (wide) {
    const innerW = w - safe.left - safe.right;
    const panel = Math.round(clamp(innerW - h * 1.5, Math.max(218, innerW * 0.23), Math.max(innerW * 0.36, 218)));
    out.panel = { x: 0, y: 0, w: panel + safe.left, h };
    out.scene = { x: out.panel.w, y: 0, w: w - out.panel.w, h };
    const bubbleH = clamp(h * 0.34, 118, 190);
    const by = safe.top + bar + 14;
    const th = Math.min(h - by - bubbleH - 6, panel * 1.18, 520);
    out.bubble = { x: safe.left + 12, y: Math.max(by, h - th - bubbleH - 44), w: panel - 24, h: bubbleH };
    out.trump = { x: safe.left + panel * 0.47, y: h, h: th };
    out.tail = 'down';
  } else {
    const visible = ih * map.keep * (w / iw);
    const head = Math.round(clamp(h - visible, Math.max(196, h * 0.27), h * 0.4)) + safe.top;
    out.panel = { x: 0, y: 0, w, h: head };
    out.scene = { x: 0, y: head, w, h: h - head };
    const th = Math.min(head - safe.top - 26, w * 0.56);
    out.trump = { x: Math.max(th * 0.42, w * 0.23), y: head, h: th };
    const bx = out.trump.x + th * 0.42;
    const by = safe.top + bar + 10;
    const bh = Math.min(head - by - 12, 206);
    out.bubble = { x: bx, y: by + (head - by - 12 - bh) * 0.7, w: w - bx - 12, h: bh };
    out.tail = 'side';
  }
  const s = out.scene;
  const cover = Math.max(s.w / iw, s.h / ih);
  const scale = Math.min(cover, (s.w / iw) * 1.1);
  const dw = iw * scale;
  const dh = ih * scale;
  out.scale = scale;
  // Spare height goes above and below; missing height is taken from the shelter floor first.
  const spare = s.h - dh;
  out.ox = s.x + (s.w - dw) / 2;
  out.oy = spare >= 0 ? s.y + spare / 2 : s.y + spare * (wide ? 0.25 : 0.02);
  out.card = { x: Math.max(s.x, out.ox), y: Math.max(s.y, out.oy), w: Math.min(s.w, dw), h: Math.min(s.h, dh) };
  out.view = {
    x0: (out.card.x - out.ox) / scale, y0: (out.card.y - out.oy) / scale,
    x1: (out.card.x + out.card.w - out.ox) / scale, y1: (out.card.y + out.card.h - out.oy) / scale,
  };
  return out;
}
