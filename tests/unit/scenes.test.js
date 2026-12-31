import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACES } from '../../src/config.js';
import { clampToShelter, inShelter, lineAt, zoneAt } from '../../src/core/geometry.js';
import { ATLAS } from '../../src/data/atlas.js';
import { ACTS, SCENES, SPRITES } from '../../src/data/scenes.js';

const each = (fn) => { for (const p of PLACES) for (const o of ['portrait', 'landscape']) fn(SCENES[p][o], `${p} ${o}`, p); };

test('routine spots and strolls stay clearly outside the shelter and in their own zone', () => {
  each((map, name) => {
    for (const z of map.zones) for (const key of ['at', 'roam']) {
      const [x, y] = z[key];
      assert.ok(!inShelter(map, x, y + 14), `${name} ${z.id} ${key}`);
      if (key === 'at') assert.equal(zoneAt(map, x, y).id, z.id, `${name} ${z.id}`);
    }
  });
});

test('no straight walk between a spot and its stroll target crosses the wall', () => {
  each((map, name) => {
    for (const z of map.zones) for (let k = 0; k <= 1; k += 0.05) {
      assert.ok(!inShelter(map, z.at[0] + (z.roam[0] - z.at[0]) * k, z.at[1] + (z.roam[1] - z.at[1]) * k), `${name} ${z.id}`);
    }
  });
});

test('any point on the shelter side ends on the shelter floor', () => {
  each((map, name) => {
    const [w, h] = map.size;
    const view = { x0: 0, y0: 0, x1: w, y1: h * map.keep };
    for (let x = 0; x <= w; x += 40) for (let y = 0; y <= h; y += 40) {
      if (inShelter(map, x, y)) assert.ok(inShelter(map, ...clampToShelter(map, view, x, y)), name);
    }
  });
});

test('the shelter is a real room: open floor alone is about a fifth of the visible picture', () => {
  each((map, name) => {
    const [w, h] = map.size;
    let inside = 0, floor = 0, all = 0;
    for (let x = 5; x < w; x += 10) for (let y = 5; y < h * map.keep; y += 10) {
      all += 1;
      inside += inShelter(map, x, y) ? 1 : 0;
      floor += y >= lineAt(map.floor, x) ? 1 : 0;
    }
    if (name.startsWith('home')) console.log(name, `floor ${((floor / all) * 100).toFixed(0)}%, with walls ${((inside / all) * 100).toFixed(0)}%`);
    assert.ok(floor / all > 0.17, `${name}: floor ${floor / all}`);
    assert.ok(inside / all > 0.25 && inside / all < 0.52, `${name}: ${inside / all}`);
  });
});

test('every activity has its frames', () => {
  each((map, name, p) => {
    for (const z of map.zones) for (const f of ACTS[p][z.act].f) assert.ok(ATLAS[SPRITES[p].act][f], `${name} ${z.act}`);
    for (const sheet of Object.values(SPRITES[p])) assert.equal(ATLAS[sheet].length, 8, sheet);
    for (const [sheet, frame] of map.people) assert.ok(ATLAS[sheet][frame], sheet);
  });
});
