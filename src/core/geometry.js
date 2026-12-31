/** Height of a left-to-right polyline at x; flat beyond its ends. */
export function lineAt(line, x) {
  if (x <= line[0][0]) return line[0][1];
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1];
    const [x1, y1] = line[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return line.at(-1)[1];
}

export function inPolygon(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The feet decide. The upper edge of the wall itself already belongs to the shelter. */
export const inShelter = (map, x, y) => y >= lineAt(map.top, x);

export function zoneAt(map, x, y) {
  return map.zones.find((z) => !z.poly || inPolygon(z.poly, x, y)) ?? map.zones.at(-1);
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Nearest place in the shelter where feet can stand, inside the visible part of the picture. */
export function clampToShelter(map, view, x, y) {
  const mx = map.hero * 0.3;
  const cx = clamp(x, view.x0 + mx, view.x1 - mx);
  return [cx, clamp(y, lineAt(map.floor, cx), view.y1 - map.hero * 0.06)];
}
