import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_INVENTORY_PRODUCTS,
  adjustProductStockRecord,
  calculateInventoryKpis,
  createProductRecord,
  extractInventoryCategories,
  filterAndSortInventory,
  formatProductPrice,
  getInventoryFilterCounts,
  getProductBadgeInfo,
  markPreorderReceivedRecord,
  resolveCategoryIconKind,
  restockProductRecord,
} from './inventoryLogic';

test('DEFAULT_INVENTORY_PRODUCTS matches 4 showcase items and 3 preorder items with accurate KPIs', () => {
  assert.equal(DEFAULT_INVENTORY_PRODUCTS.length, 7);

  const kpis = calculateInventoryKpis(DEFAULT_INVENTORY_PRODUCTS);
  assert.equal(kpis.outOfStockCount, 1);
  assert.equal(kpis.outOfStockProducts[0].name, 'Zapatos Air Jordan');
  assert.equal(kpis.preorderCount, 3);
  assert.equal(kpis.preorderProducts.length, 3);
});

test('getProductBadgeInfo applies semaphore rules (5+ green, 1-4 amber, 0 red, preorder)', () => {
  const [adidas, nike, puma, jordan, preorder] = DEFAULT_INVENTORY_PRODUCTS;

  assert.deepEqual(getProductBadgeInfo(adidas), {
    label: 'Disponible 2',
    tone: 'amber',
    status: 'low',
  });
  assert.deepEqual(getProductBadgeInfo(nike), {
    label: 'Disponible 8',
    tone: 'green',
    status: 'available',
  });
  assert.deepEqual(getProductBadgeInfo(puma), {
    label: 'Disponible 1',
    tone: 'amber',
    status: 'low',
  });
  assert.deepEqual(getProductBadgeInfo(jordan), {
    label: 'Agotado',
    tone: 'red',
    status: 'out_of_stock',
  });
  assert.deepEqual(getProductBadgeInfo(preorder), {
    label: 'Pre-orden',
    tone: 'preorder',
    status: 'preorder',
  });
});

test('formatProductPrice renders clean $price without USD suffix', () => {
  assert.equal(formatProductPrice(120), '$120');
  assert.equal(formatProductPrice(78), '$78');
  assert.equal(formatProductPrice(1250), '$1.250');
});

test('resolveCategoryIconKind matches keywords across categories and names with tag fallback', () => {
  assert.equal(resolveCategoryIconKind('Calzado'), 'shoe');
  assert.equal(resolveCategoryIconKind('', 'Tenis deportivos'), 'shoe');
  assert.equal(resolveCategoryIconKind('Camisas'), 'shirt');
  assert.equal(resolveCategoryIconKind('Ropa', 'Franela básica'), 'shirt');
  assert.equal(resolveCategoryIconKind('Pantalones'), 'pants');
  assert.equal(resolveCategoryIconKind('', 'Jean blanco talla 32'), 'pants');
  assert.equal(resolveCategoryIconKind('Gorras'), 'hat');
  assert.equal(resolveCategoryIconKind('Perfumes'), 'perfume');
  assert.equal(resolveCategoryIconKind('Relojes'), 'watch');
  assert.equal(resolveCategoryIconKind('Accesorios'), 'watch');
  assert.equal(resolveCategoryIconKind('Carteras'), 'bag');
  assert.equal(resolveCategoryIconKind('Bolsos'), 'bag');
  assert.equal(resolveCategoryIconKind('Hogar'), 'tag');
});

test('filterAndSortInventory and getInventoryFilterCounts handle stock, category, query, and sorting', () => {
  const categories = extractInventoryCategories(DEFAULT_INVENTORY_PRODUCTS, [
    'Relojes',
    'Calzado',
  ]);
  assert.deepEqual(categories, [
    'Calzado',
    'Ropa',
    'Perfumes',
    'Accesorios',
    'Relojes',
  ]);

  const counts = getInventoryFilterCounts(
    DEFAULT_INVENTORY_PRODUCTS,
    { query: '', stockFilter: 'all', category: 'Todas' },
    categories
  );

  assert.deepEqual(counts.stock, {
    all: 7,
    available: 3,
    low: 2,
    out_of_stock: 1,
    preorder: 3,
  });
  assert.equal(counts.category.Todas, 7);
  assert.equal(counts.category.Calzado, 4);
  assert.equal(counts.category.Perfumes, 1);
  assert.equal(counts.category.Relojes, 0);

  const byPriceAsc = filterAndSortInventory(DEFAULT_INVENTORY_PRODUCTS, {
    query: '',
    stockFilter: 'available',
    category: 'Calzado',
    sortBy: 'lowest_price',
  });
  assert.deepEqual(
    byPriceAsc.map((p) => p.name),
    ['Zapatos Puma', 'Zapatos Adidas', 'Zapatos Nike']
  );

  const searchNike = filterAndSortInventory(DEFAULT_INVENTORY_PRODUCTS, {
    query: 'nike',
    stockFilter: 'all',
    category: 'Todas',
    sortBy: 'recent',
  });
  assert.equal(searchNike.length, 1);
  assert.equal(searchNike[0].price, 130);
});

test('createProductRecord, restockProductRecord, adjustProductStockRecord, and markPreorderReceivedRecord update KPIs cleanly', () => {
  const created = createProductRecord(DEFAULT_INVENTORY_PRODUCTS, {
    name: 'Camisa Lino Blanca',
    category: 'Ropa',
    price: 45,
    stock: 6,
  });
  assert.equal(created.length, 8);
  assert.equal(created[0].name, 'Camisa Lino Blanca');
  assert.equal(created[0].stock, 6);

  const restocked = restockProductRecord(created, 'prod_jordan', 5);
  assert.equal(calculateInventoryKpis(restocked).outOfStockCount, 0);

  const decremented = adjustProductStockRecord(restocked, 'prod_puma', -1);
  assert.equal(calculateInventoryKpis(decremented).outOfStockCount, 1);

  const received = markPreorderReceivedRecord(decremented, 'prod_chaqueta_denim', 4);
  const kpis = calculateInventoryKpis(received);
  assert.equal(kpis.preorderCount, 2);
  const chaqueta = received.find((p) => p.id === 'prod_chaqueta_denim');
  assert.equal(chaqueta?.isPreorder, false);
  assert.equal(chaqueta?.stock, 4);
});
