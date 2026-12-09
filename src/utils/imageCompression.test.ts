import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTargetDimensions } from './imageCompression';

test('calculateTargetDimensions keeps smaller images unchanged', () => {
  assert.deepEqual(calculateTargetDimensions(600, 450, 900), {
    width: 600,
    height: 450,
    resized: false,
  });
  assert.deepEqual(calculateTargetDimensions(900, 900, 900), {
    width: 900,
    height: 900,
    resized: false,
  });
});

test('calculateTargetDimensions scales down landscape, portrait, and square photos proportionally', () => {
  // Landscape 4000x3000 -> 900x675
  assert.deepEqual(calculateTargetDimensions(4000, 3000, 900), {
    width: 900,
    height: 675,
    resized: true,
  });

  // Portrait 3024x4032 (typical mobile camera photo) -> 675x900
  assert.deepEqual(calculateTargetDimensions(3024, 4032, 900), {
    width: 675,
    height: 900,
    resized: true,
  });

  // Large square 2000x2000 -> 900x900
  assert.deepEqual(calculateTargetDimensions(2000, 2000, 900), {
    width: 900,
    height: 900,
    resized: true,
  });
});
