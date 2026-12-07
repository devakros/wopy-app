import test from 'node:test';
import assert from 'node:assert/strict';
import type { Customer } from '../types/wopy';
import {
  DEFAULT_DEMO_DEBTS,
  buildCustomerDirectory,
  buildWhatsAppReminderMessage,
  buildWhatsAppReminderUrl,
  calculateDebtStats,
  calculatePricedRowsTotal,
  computeDebtStatusFromDate,
  convertUsdToVes,
  createDebtRecord,
  filterCustomerSuggestions,
  filterDebts,
  filterDebtsByQuery,
  filterInventorySuggestions,
  findCustomerPhoneDigits,
  formatAbbreviatedSpanishDate,
  formatDebtAmount,
  formatDebtCountLabel,
  formatOverdueBadgeLabel,
  formatProductsCountLabel,
  formatSpanishDueDate,
  formatVesAmount,
  getCustomerReputation,
  getInventoryCatalog,
  parseBcvApiResponse,
  parseEditablePriceInput,
  resolveOperationPricing,
} from './debtLogic';

test('DEFAULT_DEMO_DEBTS matches initial 3 debtors and stats', () => {
  assert.equal(DEFAULT_DEMO_DEBTS.length, 3);
  assert.equal(DEFAULT_DEMO_DEBTS[0].customerName, 'Mariana');
  assert.equal(DEFAULT_DEMO_DEBTS[0].amountUsd, 150);
  assert.equal(DEFAULT_DEMO_DEBTS[0].status, 'overdue');
  assert.equal(DEFAULT_DEMO_DEBTS[0].overdueDays, 4);

  const stats = calculateDebtStats(DEFAULT_DEMO_DEBTS);
  assert.deepEqual(stats, {
    totalAmountUsd: 240,
    overdueCount: 1,
    totalCount: 3,
  });
});

test('formatDebtAmount and formatVesAmount format numbers with Spanish separators', () => {
  assert.equal(formatDebtAmount(1450), '1.450');
  assert.equal(formatDebtAmount(150), '150');
  assert.equal(formatDebtAmount(12000), '12.000');
  assert.equal(formatDebtAmount(25.5), '25,50');

  assert.equal(formatVesAmount(932.0864), '932,09');
  assert.equal(formatVesAmount(139812.96), '139.812,96');
  assert.equal(formatVesAmount(0), '0,00');
});

test('parseBcvApiResponse extracts official promedio rate and rejects invalid payloads', () => {
  assert.equal(
    parseBcvApiResponse({
      moneda: 'USD',
      fuente: 'oficial',
      compra: null,
      venta: null,
      promedio: 932.0864,
    }),
    932.0864
  );
  assert.equal(parseBcvApiResponse({ promedio: 0 }), null);
  assert.equal(parseBcvApiResponse(null), null);
});

test('convertUsdToVes multiplies cleanly and rounds to 2 decimals', () => {
  assert.equal(convertUsdToVes(150, 932.0864), 139812.96);
  assert.equal(convertUsdToVes(25, 0), 0);
});

test('filterDebts combines segmented status tab and accent-insensitive name query', () => {
  const onlyVeronica = filterDebtsByQuery(DEFAULT_DEMO_DEBTS, 'veronica');
  assert.equal(onlyVeronica.length, 1);
  assert.equal(onlyVeronica[0].customerName, 'Verónica');

  const overdueOnly = filterDebts(DEFAULT_DEMO_DEBTS, {
    statusFilter: 'overdue',
    query: '',
  });
  assert.equal(overdueOnly.length, 1);
  assert.equal(overdueOnly[0].customerName, 'Mariana');

  const overdueSearchCarlos = filterDebts(DEFAULT_DEMO_DEBTS, {
    statusFilter: 'overdue',
    query: 'Carlos',
  });
  assert.equal(overdueSearchCarlos.length, 0);
});

test('formatSpanishDueDate converts ISO date into Spanish day and month', () => {
  assert.equal(formatSpanishDueDate('2026-09-15'), '15 de septiembre');
  assert.equal(formatSpanishDueDate('2026-12-05'), '5 de diciembre');
  assert.equal(formatSpanishDueDate('30 de noviembre'), '30 de noviembre');
});

test('formatAbbreviatedSpanishDate abbreviates Spanish months on debtor cards cleanly', () => {
  assert.equal(formatAbbreviatedSpanishDate('25 de diciembre'), '25 de dic.');
  assert.equal(formatAbbreviatedSpanishDate('5 de Diciembre'), '5 de dic.');
  assert.equal(formatAbbreviatedSpanishDate('15 de septiembre'), '15 de sep.');
  assert.equal(formatAbbreviatedSpanishDate('30 de noviembre'), '30 de nov.');
  assert.equal(
    formatAbbreviatedSpanishDate('25 de diciembre', '2026-12-25'),
    '25 de dic.'
  );
  assert.equal(formatAbbreviatedSpanishDate('Por definir', null), 'Por definir');
});

test('computeDebtStatusFromDate automatically flags past due dates as overdue', () => {
  const today = new Date(2026, 11, 4, 12, 0, 0); // Dec 4, 2026
  assert.deepEqual(computeDebtStatusFromDate('2026-11-30', today), {
    status: 'overdue',
    overdueDays: 4,
  });
  assert.deepEqual(computeDebtStatusFromDate('2026-12-04', today), {
    status: 'pending',
  });
  assert.deepEqual(computeDebtStatusFromDate('2026-12-10', today), {
    status: 'pending',
  });
  assert.deepEqual(computeDebtStatusFromDate('', today), {
    status: 'pending',
  });
});

test('createDebtRecord supports optional dueDateInput, auto-overdue calculation, and items', () => {
  const now = new Date(2026, 11, 4, 12, 0, 0);
  const withPastDate = createDebtRecord(
    DEFAULT_DEMO_DEBTS,
    {
      customerName: 'Camila',
      amountUsd: 1210,
      dueDateInput: '2026-12-01',
      items: [
        { name: 'Un pantalón', quantity: 2 },
        { name: '   ', quantity: 1 },
      ],
    },
    now
  );

  assert.equal(withPastDate.length, 4);
  assert.equal(withPastDate[0].customerName, 'Camila');
  assert.equal(withPastDate[0].dueDateLabel, '1 de diciembre');
  assert.equal(withPastDate[0].status, 'overdue');
  assert.equal(withPastDate[0].overdueDays, 3);
  assert.deepEqual(withPastDate[0].items, [{ name: 'Un pantalón', quantity: 2 }]);

  const stats = calculateDebtStats(withPastDate);
  assert.equal(stats.totalAmountUsd, 1450);
  assert.equal(formatDebtAmount(stats.totalAmountUsd), '1.450');
  assert.equal(stats.overdueCount, 2);

  const withoutDate = createDebtRecord(
    DEFAULT_DEMO_DEBTS,
    {
      customerName: 'María',
      amountUsd: 40,
    },
    now
  );
  assert.equal(withoutDate[0].dueDateLabel, 'Por definir');
  assert.equal(withoutDate[0].status, 'pending');
});

test('createDebtRecord rejects empty name or non-positive amount', () => {
  assert.throws(() =>
    createDebtRecord(DEFAULT_DEMO_DEBTS, {
      customerName: '   ',
      amountUsd: 50,
      dueDateInput: '2026-12-10',
    })
  );
  assert.throws(() =>
    createDebtRecord(DEFAULT_DEMO_DEBTS, {
      customerName: 'Ana',
      amountUsd: 0,
      dueDateInput: '2026-12-10',
    })
  );
});

test('buildWhatsAppReminderMessage and URL include USD, Bs reference, and optional phone digits', () => {
  const mariana = DEFAULT_DEMO_DEBTS[0];
  const msg = buildWhatsAppReminderMessage(mariana, 932.0864);
  assert.equal(
    msg,
    'Hola Mariana, te escribo de la tienda para recordarte tu saldo pendiente de $150 USD (Ref. Bs. 139.812,96) con fecha de pago 15 de septiembre.'
  );

  const customers: Customer[] = [
    {
      id: 'c1',
      name: 'Mariana Gómez',
      whatsapp: '+58 412-555-1234',
      badgeLabel: 'Cliente frecuente',
      createdAt: '',
      updatedAt: '',
    },
  ];
  const digits = findCustomerPhoneDigits(customers, 'Mariana');
  assert.equal(digits, '584125551234');

  const urlWithPhone = buildWhatsAppReminderUrl(mariana, 932.0864, digits);
  assert.ok(urlWithPhone.startsWith('https://wa.me/584125551234?text='));
  assert.ok(urlWithPhone.includes(encodeURIComponent('$150 USD')));

  const urlWithoutPhone = buildWhatsAppReminderUrl(mariana, 932.0864);
  assert.ok(urlWithoutPhone.startsWith('https://wa.me/?text='));
});

test('format helpers handle singular and plural labels cleanly', () => {
  assert.equal(formatDebtCountLabel(1), '1 deudor registrado');
  assert.equal(formatDebtCountLabel(3), '3 deudores registrados');
  assert.equal(formatOverdueBadgeLabel(1), 'En mora 1 día');
  assert.equal(formatOverdueBadgeLabel(4), 'En mora 4 días');
});

test('buildCustomerDirectory, filterCustomerSuggestions, and getCustomerReputation reflect history', () => {
  const customers: Customer[] = [
    {
      id: 'c_lucia',
      name: 'Lucía Pérez',
      whatsapp: '+58 414 111 2233',
      badgeLabel: 'Cliente frecuente',
      createdAt: '',
      updatedAt: '',
    },
  ];

  const dir = buildCustomerDirectory(customers, DEFAULT_DEMO_DEBTS);
  assert.equal(dir.length, 4);
  assert.equal(filterCustomerSuggestions(dir, 'ver').length, 1);
  assert.equal(filterCustomerSuggestions(dir, 'ver')[0].name, 'Verónica');

  assert.deepEqual(getCustomerReputation('Verónica', DEFAULT_DEMO_DEBTS, customers), {
    label: 'Confianza: Moderada',
    tone: 'green',
  });
  assert.deepEqual(getCustomerReputation('Mariana', DEFAULT_DEMO_DEBTS, customers), {
    label: 'Confianza: En mora',
    tone: 'pink',
  });
  assert.deepEqual(getCustomerReputation('Lucía Pérez', DEFAULT_DEMO_DEBTS, customers), {
    label: 'Confianza: Alta',
    tone: 'green',
  });
  assert.equal(getCustomerReputation('Persona Nueva', DEFAULT_DEMO_DEBTS, customers), null);
});

test('getInventoryCatalog, filterInventorySuggestions, and calculatePricedRowsTotal compute sum accurately', () => {
  const fallbackCatalog = getInventoryCatalog([]);
  assert.ok(fallbackCatalog.some((p) => p.name === 'Jean Blanco talla 32' && p.priceUsd === 130));

  const liveCatalog = getInventoryCatalog([
    {
      id: 'prod_adidas',
      name: 'Zapatos Adidas',
      category: 'Calzado',
      price: 120,
      sizes: '39, 40',
      stock: 2,
    },
  ]);
  assert.equal(liveCatalog.length, 1);
  assert.equal(liveCatalog[0].name, 'Zapatos Adidas');
  assert.equal(liveCatalog[0].priceUsd, 120);
  assert.equal(liveCatalog[0].stock, 2);

  const matches = filterInventorySuggestions(liveCatalog, 'adidas');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].priceUsd, 120);

  const total = calculatePricedRowsTotal([
    { priceUsd: 130, quantity: 2 },
    { priceUsd: 45, quantity: 1 },
    { quantity: 3 },
  ]);
  assert.equal(total, 305);
});

test('buildWhatsAppReminderMessage mentions debt items and formatProductsCountLabel formats singular/plural', () => {
  assert.equal(formatProductsCountLabel(1), '1 producto');
  assert.equal(formatProductsCountLabel(3), '3 productos');

  const msgWithItems = buildWhatsAppReminderMessage(
    {
      ...DEFAULT_DEMO_DEBTS[0],
      items: [
        { name: 'Zapatos Adidas', quantity: 1, priceUsd: 155 },
        { name: 'Camisa', quantity: 2, priceUsd: 20 },
      ],
    },
    932.0864
  );
  assert.ok(msgWithItems.includes('Zapatos Adidas y Camisa (x2)'));
  assert.ok(msgWithItems.includes('$150 USD'));
});

test('parseEditablePriceInput parses decimal prices and handles empty/invalid inputs', () => {
  assert.equal(parseEditablePriceInput('25'), 25);
  assert.equal(parseEditablePriceInput('25,50'), 25.5);
  assert.equal(parseEditablePriceInput(' 30.75 '), 30.75);
  assert.equal(parseEditablePriceInput('0'), 0);
  assert.equal(parseEditablePriceInput(''), undefined);
  assert.equal(parseEditablePriceInput('   '), undefined);
  assert.equal(parseEditablePriceInput('-5'), undefined);
  assert.equal(parseEditablePriceInput('abc'), undefined);
});

test('resolveOperationPricing supports per-customer discount and markup without mutating catalog price', () => {
  // 1. Explicit unitPriceUsd override ($30 catalog -> $25 for María)
  const discounted = resolveOperationPricing({
    items: [
      {
        productId: 'inv_pantalon',
        name: 'Pantalón',
        quantity: 1,
        explicitUnitPriceUsd: 25,
        catalogPriceUsd: 30,
      },
    ],
    providedTotalUsd: 25,
  });
  assert.equal(discounted.totalUsd, 25);
  assert.equal(discounted.items[0].unitPriceUsd, 25);
  assert.equal(discounted.items[0].catalogPriceUsd, 30);
  assert.equal(discounted.items[0].isCustomPrice, true);

  // 2. Explicit unitPriceUsd wins even if providedTotalUsd mistakenly kept catalog $30
  const explicitWinsOverCatalogTotal = resolveOperationPricing({
    items: [
      {
        productId: 'inv_pantalon',
        name: 'Pantalón',
        quantity: 1,
        explicitUnitPriceUsd: 25,
        catalogPriceUsd: 30,
      },
    ],
    providedTotalUsd: 30,
  });
  assert.equal(explicitWinsOverCatalogTotal.totalUsd, 25);
  assert.equal(explicitWinsOverCatalogTotal.items[0].unitPriceUsd, 25);

  // 3. Single item where only providedTotalUsd ($25) was passed without unitPriceUsd
  const singleTotalOverride = resolveOperationPricing({
    items: [
      {
        productId: 'inv_pantalon',
        name: 'Pantalón',
        quantity: 2,
        catalogPriceUsd: 30,
      },
    ],
    providedTotalUsd: 50,
  });
  assert.equal(singleTotalOverride.totalUsd, 50);
  assert.equal(singleTotalOverride.items[0].unitPriceUsd, 25);
  assert.equal(singleTotalOverride.items[0].isCustomPrice, true);

  // 4. Multi-row custom price + standard catalog price
  const mixed = resolveOperationPricing({
    items: [
      {
        productId: 'inv_pantalon',
        name: 'Pantalón',
        quantity: 2,
        explicitUnitPriceUsd: 25,
        catalogPriceUsd: 30,
      },
      {
        productId: 'inv_camisa',
        name: 'Camisa',
        quantity: 1,
        catalogPriceUsd: 20,
      },
    ],
  });
  assert.equal(mixed.totalUsd, 70);
  assert.equal(mixed.items[0].unitPriceUsd, 25);
  assert.equal(mixed.items[1].unitPriceUsd, 20);
  assert.equal(mixed.items[1].isCustomPrice, false);
});

