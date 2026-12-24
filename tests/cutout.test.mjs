import assert from 'node:assert/strict';
import { cleanCutoutAlpha } from '../src/cutoutClean.ts';

const W = 200;
const H = 200;
const data = new Uint8ClampedArray(W * H * 4);
const set = (x, y, a) => { data[(y * W + x) * 4 + 3] = a; };
const rect = (x0, y0, w, h, a) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, a);
};
const alphaAt = (x, y) => data[(y * W + x) * 4 + 3];

// Faint haze over the whole background, a main subject, a second
// large subject, and small speckle islands like the AI remover leaves.
rect(0, 0, W, H, 20);
rect(60, 60, 80, 80, 255);
rect(10, 10, 30, 30, 255);
rect(160, 20, 4, 4, 200);
rect(20, 160, 6, 3, 90);
rect(100, 170, 3, 3, 255);

cleanCutoutAlpha(data, W, H);

assert.equal(alphaAt(100, 100), 255, 'main subject survives');
assert.equal(alphaAt(25, 25), 255, 'second large subject survives');
assert.equal(alphaAt(162, 22), 0, 'strong small speckle is removed');
assert.equal(alphaAt(22, 161), 0, 'faint speckle cluster is removed');
assert.equal(alphaAt(101, 171), 0, 'tiny opaque dot is removed');
assert.equal(alphaAt(5, 195), 0, 'faint background haze is removed');
console.log('cutout speckle cleanup passed');
