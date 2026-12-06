import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_NAV_STACK,
  getActiveToolFromStack,
  markDrawersSilentAndPush,
  popStackEntry,
  pushStackEntry,
  stripSilentDrawersBelowTop,
  toolIdToRoute,
} from './navigationStack';

test('pushStackEntry appends new routes and ignores consecutive duplicates', () => {
  const s1 = pushStackEntry(INITIAL_NAV_STACK, 'drawer', 'k1');
  assert.equal(s1.length, 2);
  assert.equal(s1[1].route, 'drawer');

  const s1Dup = pushStackEntry(s1, 'drawer', 'k2');
  assert.equal(s1Dup, s1);

  const s2 = pushStackEntry(s1, 'settings', 'k3');
  const s3 = pushStackEntry(s2, 'settings:theme', 'k4');
  assert.deepEqual(
    s3.map((e) => e.route),
    ['chat', 'drawer', 'settings', 'settings:theme']
  );
});

test('popStackEntry pops top route without removing root chat', () => {
  const s = pushStackEntry(
    pushStackEntry(INITIAL_NAV_STACK, 'drawer', 'k1'),
    'settings',
    'k2'
  );
  const popped = popStackEntry(s);
  assert.deepEqual(
    popped.map((e) => e.route),
    ['chat', 'drawer']
  );

  const root = popStackEntry(INITIAL_NAV_STACK);
  assert.equal(root, INITIAL_NAV_STACK);
});

test('markDrawersSilentAndPush + stripSilentDrawersBelowTop preserves top key and cleans drawer', () => {
  const withDrawer = pushStackEntry(INITIAL_NAV_STACK, 'drawer', 'k1');
  const pushedTool = markDrawersSilentAndPush(
    withDrawer,
    toolIdToRoute('clientes'),
    'k2'
  );
  assert.equal(pushedTool[1].silentExit, true);
  assert.equal(pushedTool[2].key, 'k2');

  const settled = stripSilentDrawersBelowTop(pushedTool);
  assert.deepEqual(
    settled.map((e) => e.route),
    ['chat', 'tool:clientes']
  );
  assert.equal(settled[1].key, 'k2');
  assert.equal(getActiveToolFromStack(settled), 'clientes');
  assert.equal(toolIdToRoute('inventario'), 'tool:inventario');
});
