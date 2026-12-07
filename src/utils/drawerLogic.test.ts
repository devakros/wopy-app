import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PINNED_IDS,
  getGreetingFirstName,
  normalizePinnedIds,
  splitToolsByPinned,
  toggleToolPin,
} from './drawerLogic';

test('splitToolsByPinned splits initial Favoritas and Herramientas accurately', () => {
  const { favorites, tools } = splitToolsByPinned(DEFAULT_PINNED_IDS);
  assert.deepEqual(
    favorites.map((t) => t.label),
    ['Chat', 'Libreta', 'Clientes', 'Inventario', 'Notas']
  );
  assert.deepEqual(
    tools.map((t) => t.label),
    ['Tienda', 'Agentes', 'Conocimiento', 'Campañas', 'Canales']
  );
});

test('toggleToolPin moves unpinned tool from Herramientas up to Favoritas', () => {
  const next = toggleToolPin(DEFAULT_PINNED_IDS, 'tienda');
  const { favorites, tools } = splitToolsByPinned(next);
  assert.equal(favorites.some((t) => t.id === 'tienda'), true);
  assert.equal(tools.some((t) => t.id === 'tienda'), false);
});

test('toggleToolPin moves pinned tool from Favoritas down to Herramientas', () => {
  const next = toggleToolPin(DEFAULT_PINNED_IDS, 'inventario');
  const { favorites, tools } = splitToolsByPinned(next);
  assert.equal(favorites.some((t) => t.id === 'inventario'), false);
  assert.equal(tools.some((t) => t.id === 'inventario'), true);
});

test('toggleToolPin never unpins Chat from Favoritas', () => {
  const next = toggleToolPin(DEFAULT_PINNED_IDS, 'chat');
  const { favorites } = splitToolsByPinned(next);
  assert.equal(favorites[0].id, 'chat');
  assert.equal(favorites.some((t) => t.id === 'chat'), true);
});

test('normalizePinnedIds enforces chat, migrates legacy productos, and filters invalid entries', () => {
  const normalized = normalizePinnedIds(['invalid', 'productos', 'campanas', 'campanas']);
  assert.deepEqual(normalized, ['chat', 'inventario', 'campanas']);
});

test('getGreetingFirstName preserves accented Mónica for Monica Salas and uses first name otherwise', () => {
  assert.equal(getGreetingFirstName('Monica Salas'), 'Mónica');
  assert.equal(getGreetingFirstName('Laura Gómez'), 'Laura');
  assert.equal(getGreetingFirstName(''), 'Mónica');
});
