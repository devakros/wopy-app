import test from 'node:test';
import assert from 'node:assert/strict';
import type { Customer, DebtItem, ProductItem } from '../types/wopy';
import {
  buildDailyFinancialReport,
  buildInventoryStockDetail,
  buildPersonalizedReminder,
  computeBulkPriceAdjustments,
  findCriticalStockProducts,
  rankTopDebtors,
} from './managerAgentLogic';

const SAMPLE_PRODUCTS: ProductItem[] = [
  {
    id: 'p1',
    name: 'Camisa Oxford Blanca',
    category: 'Ropa',
    price: 30,
    sizes: 'M, L',
    stock: 2,
    isPreorder: false,
  },
  {
    id: 'p2',
    name: 'Camisa Polo Azul',
    category: 'Camisas',
    price: 25,
    sizes: 'S, M',
    stock: 9,
    isPreorder: false,
  },
  {
    id: 'p3',
    name: 'Zapatos Nike',
    category: 'Calzado',
    price: 120,
    sizes: '40, 41',
    stock: 0,
    isPreorder: false,
  },
  {
    id: 'p4',
    name: 'Chaqueta Denim',
    category: 'Ropa',
    price: 85,
    sizes: 'M',
    stock: 0,
    isPreorder: true,
  },
];

const SAMPLE_CUSTOMERS: Customer[] = [
  {
    id: 'c1',
    name: 'Mariana',
    whatsapp: '04129579287',
    badgeLabel: 'En mora',
    status: 'En mora',
    trustLevel: 'Baja',
    overdueDays: 6,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  },
  {
    id: 'c2',
    name: 'Carlos',
    whatsapp: '04141112233',
    badgeLabel: 'Deudor',
    status: 'Deudor',
    trustLevel: 'Alta',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  },
];

const SAMPLE_DEBTS: DebtItem[] = [
  {
    id: 'd1',
    clientId: 'c1',
    customerName: 'Mariana',
    amountUsd: 150,
    dueDateLabel: '28 de noviembre',
    status: 'overdue',
    overdueDays: 6,
    items: [{ name: 'Zapatos Nike', quantity: 1, priceUsd: 150 }],
    createdAt: '2026-11-20T10:00:00.000Z',
  },
  {
    id: 'd2',
    clientId: 'c2',
    customerName: 'Carlos',
    amountUsd: 65,
    dueDateLabel: '10 de diciembre',
    status: 'pending',
    items: [{ name: 'Camisa Polo Azul', quantity: 1, priceUsd: 65 }],
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'd3',
    clientId: 'c2',
    customerName: 'Carlos',
    amountUsd: 100,
    dueDateLabel: '12 de diciembre',
    status: 'pending',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
];

test('buildPersonalizedReminder adapts tone to overdue/low-trust vs high-trust customer and includes USD + Bs + WhatsApp link', () => {
  const overdueReminder = buildPersonalizedReminder({
    customer: SAMPLE_CUSTOMERS[0],
    debts: SAMPLE_DEBTS,
    bcvRate: 100,
    storeName: 'Boutique Monica',
  });

  assert.equal(overdueReminder.toneLabel, 'Tono firme y directo');
  assert.equal(overdueReminder.debtUsd, 150);
  assert.equal(overdueReminder.vesAmount, 15000);
  assert.match(overdueReminder.message, /\$150 USD/);
  assert.match(overdueReminder.message, /Bs\. 15\.000,00/);
  assert.match(overdueReminder.message, /6 días de atraso/);
  assert.match(overdueReminder.whatsappUrl, /^https:\/\/wa\.me\/04129579287\?text=/);

  const highTrustReminder = buildPersonalizedReminder({
    customer: SAMPLE_CUSTOMERS[1],
    debts: SAMPLE_DEBTS,
    bcvRate: 100,
    storeName: 'Boutique Monica',
  });

  assert.equal(highTrustReminder.toneLabel, 'Cercano de confianza');
  assert.equal(highTrustReminder.debtUsd, 165);
  assert.match(highTrustReminder.message, /puntualidad/);
  assert.match(highTrustReminder.message, /\$165 USD/);
});

test('rankTopDebtors aggregates multiple debts per client and sorts descending by totalDebtUsd', () => {
  const ranking = rankTopDebtors(SAMPLE_DEBTS, 100);
  assert.equal(ranking.totalPendingUsd, 315);
  assert.equal(ranking.totalPendingVes, 31500);
  assert.equal(ranking.entries.length, 2);
  assert.equal(ranking.entries[0].customerName, 'Carlos');
  assert.equal(ranking.entries[0].totalDebtUsd, 165);
  assert.equal(ranking.entries[0].debtsCount, 2);
  assert.equal(ranking.entries[1].customerName, 'Mariana');
  assert.equal(ranking.entries[1].totalDebtUsd, 150);
  assert.equal(ranking.entries[1].status, 'overdue');
});

test('buildInventoryStockDetail matches plural Spanish queries and converts USD to Bs', () => {
  const detail = buildInventoryStockDetail(SAMPLE_PRODUCTS, 'camisas', 100);
  assert.equal(detail.items.length, 2);
  assert.equal(detail.totalUnits, 11);
  assert.equal(detail.items[0].priceVes, 3000);
  assert.equal(detail.items[0].stockStatusLabel, 'Stock bajo');
  assert.equal(detail.items[1].stockStatusLabel, 'Disponible');
});

test('computeBulkPriceAdjustments computes preview without mutating original product prices', () => {
  const preview = computeBulkPriceAdjustments(SAMPLE_PRODUCTS, {
    queryOrCategory: 'camisas',
    percentChange: 10,
    bcvRate: 100,
    previewId: 'test_prev',
  });

  assert.equal(preview.adjustmentLabel, '+10%');
  assert.equal(preview.updates.length, 2);
  assert.deepEqual(
    preview.updates.map((u) => [u.oldPriceUsd, u.newPriceUsd]),
    [
      [30, 33],
      [25, 27.5],
    ]
  );
  assert.equal(SAMPLE_PRODUCTS[0].price, 30);
});

test('buildDailyFinancialReport sums today cash sales, collections, credit issued, and active receivables', () => {
  const now = new Date(2026, 11, 6, 14, 0, 0);
  const report = buildDailyFinancialReport({
    now,
    bcvRate: 100,
    debts: SAMPLE_DEBTS,
    activityRows: [
      {
        id: 'a1',
        client_id: 'c2',
        action_type: 'compra',
        description: 'Venta al contado: Camisa Polo Azul',
        amount: 50,
        created_at: new Date(2026, 11, 6, 10, 0, 0).toISOString(),
      },
      {
        id: 'a2',
        client_id: 'c1',
        action_type: 'pago',
        description: 'Abono a deuda: Zapatos Nike',
        amount: 30,
        created_at: new Date(2026, 11, 6, 12, 0, 0).toISOString(),
      },
      {
        id: 'a3',
        client_id: 'c1',
        action_type: 'deuda',
        description: 'Compra fiada: Camisa',
        amount: 30,
        created_at: new Date(2026, 11, 6, 13, 0, 0).toISOString(),
      },
      {
        id: 'a4',
        client_id: 'c1',
        action_type: 'compra',
        description: 'Venta de ayer',
        amount: 999,
        created_at: new Date(2026, 11, 5, 18, 0, 0).toISOString(),
      },
    ],
  });

  assert.equal(report.cashSalesUsd, 50);
  assert.equal(report.collectionsPaidUsd, 30);
  assert.equal(report.totalIncomeUsd, 80);
  assert.equal(report.totalIncomeVes, 8000);
  assert.equal(report.newCreditUsd, 30);
  assert.equal(report.pendingReceivablesUsd, 315);
  assert.equal(report.pendingReceivablesVes, 31500);
  assert.equal(report.overdueReceivablesUsd, 150);
  assert.equal(report.activeDebtorsCount, 2);
  assert.equal(report.overdueDebtorsCount, 1);
});

test('findCriticalStockProducts excludes preorders and builds supplier purchase order text', () => {
  const alert = findCriticalStockProducts(SAMPLE_PRODUCTS, 5, {
    bcvRate: 100,
    storeName: 'Boutique Monica',
  });

  assert.equal(alert.threshold, 5);
  assert.equal(alert.items.length, 2);
  assert.equal(alert.items[0].name, 'Zapatos Nike');
  assert.equal(alert.items[0].stock, 0);
  assert.equal(alert.items[1].name, 'Camisa Oxford Blanca');
  assert.equal(alert.items[1].stock, 2);
  assert.match(alert.supplierOrderText, /Pedido de reposición · Boutique Monica/);
  assert.match(alert.supplierOrderText, /Zapatos Nike/);
  assert.match(alert.supplierWhatsappUrl, /^https:\/\/wa\.me\/\?text=/);
});
