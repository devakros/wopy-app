import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assembleWorkspaceSnapshot,
  computeInventoryDbStatus,
  detectSupabaseCategoryIconKey,
  fromSupabaseClientStatus,
  fromSupabaseConfidence,
  fromSupabaseIconKey,
  toSupabaseClientStatus,
  toSupabaseConfidence,
  toSupabaseIconKey,
} from './supabaseMappers';

test('supabase icon key mappers convert between frontend and DB keys accurately', () => {
  assert.equal(detectSupabaseCategoryIconKey('Calzado'), 'shoe');
  assert.equal(detectSupabaseCategoryIconKey('Camisas'), 'shirt');
  assert.equal(detectSupabaseCategoryIconKey('Pantalones'), 'pants');
  assert.equal(detectSupabaseCategoryIconKey('Gorras'), 'cap');
  assert.equal(detectSupabaseCategoryIconKey('Perfumes'), 'perfume');
  assert.equal(detectSupabaseCategoryIconKey('Relojes'), 'watch');
  assert.equal(detectSupabaseCategoryIconKey('Carteras'), 'bag');
  assert.equal(detectSupabaseCategoryIconKey('Otros'), 'generic');

  assert.equal(toSupabaseIconKey('hat'), 'cap');
  assert.equal(toSupabaseIconKey('tag'), 'generic');
  assert.equal(fromSupabaseIconKey('cap'), 'hat');
  assert.equal(fromSupabaseIconKey('generic'), 'tag');
});

test('computeInventoryDbStatus maps stock levels to agotado, stock_bajo, disponible, and pre_orden', () => {
  assert.equal(computeInventoryDbStatus(0), 'agotado');
  assert.equal(computeInventoryDbStatus(1), 'stock_bajo');
  assert.equal(computeInventoryDbStatus(4), 'stock_bajo');
  assert.equal(computeInventoryDbStatus(5), 'disponible');
  assert.equal(computeInventoryDbStatus(12), 'disponible');
  assert.equal(computeInventoryDbStatus(0, true), 'pre_orden');
});

test('client status and confidence mappers round-trip DB enums cleanly', () => {
  assert.equal(toSupabaseClientStatus('Nuevo cliente'), 'nuevo_cliente');
  assert.equal(toSupabaseClientStatus('Al día'), 'al_dia');
  assert.equal(toSupabaseClientStatus('Deudor'), 'deudor');
  assert.equal(toSupabaseClientStatus('En mora'), 'en_mora');

  assert.equal(fromSupabaseClientStatus('nuevo_cliente'), 'Nuevo cliente');
  assert.equal(fromSupabaseClientStatus('al_dia'), 'Al día');
  assert.equal(fromSupabaseClientStatus('deudor'), 'Deudor');
  assert.equal(fromSupabaseClientStatus('en_mora'), 'En mora');

  assert.equal(toSupabaseConfidence('Sin historial'), 'sin_historial');
  assert.equal(toSupabaseConfidence('Alta'), 'alta');
  assert.equal(fromSupabaseConfidence('moderada'), 'Moderada');
  assert.equal(fromSupabaseConfidence('baja'), 'Baja');
});

test('assembleWorkspaceSnapshot joins categories, inventory, clients, activity logs, debts, and debt_items', () => {
  const now = new Date('2026-12-04T15:00:00.000Z');
  const snapshot = assembleWorkspaceSnapshot(
    {
      categories: [
        { id: 'cat_1', name: 'Calzado', icon_key: 'shoe' },
        { id: 'cat_2', name: 'Gorras', icon_key: 'cap' },
      ],
      inventoryRows: [
        {
          id: 'inv_1',
          name: 'Zapatos Adidas',
          category_id: 'cat_1',
          price: 120,
          size: '40',
          stock: 2,
          status: 'stock_bajo',
          image_url: null,
          created_at: '2026-12-04T10:00:00.000Z',
          categories: { id: 'cat_1', name: 'Calzado', icon_key: 'shoe' },
        },
      ],
      clientRows: [
        {
          id: 'cli_1',
          name: 'Mariana',
          phone: '04129579287',
          status: 'en_mora',
          confidence: 'moderada',
          gender: 'Femenino',
          notes: 'Prefiere talla 40',
          created_at: '2026-12-01T10:00:00.000Z',
        },
      ],
      activityRows: [
        {
          id: 'act_2',
          client_id: 'cli_1',
          action_type: 'deuda',
          description: 'Compra fiada: Zapatos Adidas',
          amount: 120,
          created_at: '2026-12-04T14:00:00.000Z',
        },
        {
          id: 'act_1',
          client_id: 'cli_1',
          action_type: 'creacion',
          description: 'Cliente registrado en Wopy',
          amount: 0,
          created_at: '2026-12-01T10:00:00.000Z',
        },
      ],
      debtRows: [
        {
          id: 'debt_1',
          client_id: 'cli_1',
          total_amount: 120,
          due_date: '2026-11-30',
          status: 'en_mora',
          created_at: '2026-12-04T14:00:00.000Z',
          clients: { id: 'cli_1', name: 'Mariana', phone: '04129579287', status: 'en_mora' },
          debt_items: [
            {
              id: 'di_1',
              debt_id: 'debt_1',
              product_id: 'inv_1',
              quantity: 1,
              price_at_moment: 120,
              inventory: {
                id: 'inv_1',
                name: 'Zapatos Adidas',
                price: 120,
                category_id: 'cat_1',
                categories: { id: 'cat_1', name: 'Calzado', icon_key: 'shoe' },
              },
            },
          ],
        },
      ],
    },
    now
  );

  assert.equal(snapshot.categories.length, 2);
  assert.equal(snapshot.categories[1].iconKey, 'hat');

  assert.equal(snapshot.products.length, 1);
  assert.equal(snapshot.products[0].category, 'Calzado');
  assert.equal(snapshot.products[0].iconKey, 'shoe');

  assert.equal(snapshot.debts.length, 1);
  assert.equal(snapshot.debts[0].customerName, 'Mariana');
  assert.equal(snapshot.debts[0].status, 'overdue');
  assert.equal(snapshot.debts[0].overdueDays, 4);
  assert.equal(snapshot.debts[0].items?.[0].name, 'Zapatos Adidas');

  assert.equal(snapshot.customers.length, 1);
  assert.equal(snapshot.customers[0].status, 'En mora');
  assert.equal(snapshot.customers[0].trustLevel, 'Moderada');
  assert.equal(snapshot.customers[0].purchases?.length, 1);
  assert.equal(snapshot.customers[0].purchases?.[0].iconType, 'shoe');
  assert.equal(snapshot.customers[0].activityLog?.length, 2);
  assert.equal(snapshot.customers[0].activityLog?.[0].kind, 'debt');
  assert.equal(snapshot.customers[0].activityLog?.[1].kind, 'created');
  assert.equal(snapshot.archivedDebts.length, 0);
});

test('assembleWorkspaceSnapshot computes partial payment breakdown and separates archived debts', () => {
  const now = new Date('2026-12-04T15:00:00.000Z');
  const snapshot = assembleWorkspaceSnapshot(
    {
      categories: [{ id: 'cat_1', name: 'Calzado', icon_key: 'shoe' }],
      inventoryRows: [],
      clientRows: [
        {
          id: 'cli_1',
          name: 'Mariana',
          phone: '04125551234',
          status: 'en_mora',
          confidence: 'moderada',
          gender: 'Femenino',
          notes: '',
          created_at: '2026-08-20T10:00:00.000Z',
        },
      ],
      activityRows: [
        {
          id: 'act_pay',
          client_id: 'cli_1',
          action_type: 'pago',
          description: 'Abono a deuda: Zapatos Adidas',
          amount: 5,
          created_at: '2026-09-01T14:00:00.000Z',
        },
      ],
      debtRows: [
        {
          id: 'debt_active',
          client_id: 'cli_1',
          total_amount: 150,
          due_date: '2026-11-24',
          status: 'en_mora',
          created_at: '2026-08-25T10:00:00.000Z',
          debt_items: [
            {
              id: 'di_1',
              debt_id: 'debt_active',
              product_id: 'inv_1',
              quantity: 1,
              price_at_moment: 155,
              inventory: {
                id: 'inv_1',
                name: 'Zapatos Adidas',
                price: 155,
                category_id: 'cat_1',
                categories: { id: 'cat_1', name: 'Calzado', icon_key: 'shoe' },
              },
            },
          ],
        },
        {
          id: 'debt_archived',
          client_id: 'cli_1',
          total_amount: 45,
          due_date: '2026-12-20',
          status: 'archivada',
          created_at: '2026-08-20T10:00:00.000Z',
          debt_items: [],
        },
      ],
    },
    now
  );

  assert.equal(snapshot.debts.length, 1);
  assert.equal(snapshot.debts[0].initialAmountUsd, 155);
  assert.equal(snapshot.debts[0].paidAmountUsd, 5);
  assert.equal(snapshot.debts[0].amountUsd, 150);
  assert.equal(snapshot.debts[0].lastPaymentDateLabel, '1 de septiembre');
  assert.equal(snapshot.debts[0].items?.[0].iconKey, 'shoe');

  assert.equal(snapshot.archivedDebts.length, 1);
  assert.equal(snapshot.archivedDebts[0].id, 'debt_archived');
  assert.equal(snapshot.archivedDebts[0].isArchived, true);
});

test('assembleWorkspaceSnapshot maps cash purchases (compra) into customer purchases as Pagado', () => {
  const now = new Date('2026-12-06T15:00:00.000Z');
  const snapshot = assembleWorkspaceSnapshot(
    {
      categories: [],
      inventoryRows: [],
      clientRows: [
        {
          id: 'cli_cash',
          name: 'Valeria',
          phone: '04120001122',
          status: 'al_dia',
          confidence: 'alta',
          gender: 'Femenino',
          notes: '',
          created_at: '2026-12-06T12:00:00.000Z',
        },
      ],
      activityRows: [
        {
          id: 'act_cash_1',
          client_id: 'cli_cash',
          action_type: 'compra',
          description: 'Venta al contado: Camisa Polo (x2)',
          amount: 50,
          created_at: '2026-12-06T12:00:00.000Z',
        },
      ],
      debtRows: [],
    },
    now
  );

  assert.equal(snapshot.customers[0].purchases?.length, 1);
  assert.equal(snapshot.customers[0].purchases?.[0].itemName, 'Camisa Polo (x2)');
  assert.equal(snapshot.customers[0].purchases?.[0].amountUsd, 50);
  assert.equal(snapshot.customers[0].purchases?.[0].statusLabel, 'Pagado');
  assert.equal(snapshot.customers[0].purchases?.[0].statusTone, 'green');
});

test('assembleWorkspaceSnapshot maps note_groups and note_items with pending items ordered before completed', () => {
  const snapshot = assembleWorkspaceSnapshot({
    categories: [],
    inventoryRows: [],
    clientRows: [],
    activityRows: [],
    debtRows: [],
    noteGroupRows: [
      { id: 'ng_2', title: 'Supermercado', position: 2, created_at: '2026-12-06T10:01:00Z' },
      { id: 'ng_1', title: 'Centro Comercial', position: 1, created_at: '2026-12-06T10:00:00Z' },
    ],
    noteItemRows: [
      {
        id: 'ni_1',
        group_id: 'ng_1',
        text: '5 pantalones negros',
        is_completed: true,
        position: 0,
        created_at: '2026-12-06T10:00:00Z',
      },
      {
        id: 'ni_2',
        group_id: 'ng_1',
        text: '3 blusas',
        is_completed: false,
        position: 1,
        created_at: '2026-12-06T10:01:00Z',
      },
    ],
  });

  assert.equal(snapshot.noteGroups.length, 2);
  assert.equal(snapshot.noteGroups[0].title, 'Centro Comercial');
  assert.deepEqual(
    snapshot.noteGroups[0].items.map((i) => i.id),
    ['ni_2', 'ni_1']
  );
});

test('assembleWorkspaceSnapshot preserves external (null product_id) item names even after partial payments', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  const snapshot = assembleWorkspaceSnapshot(
    {
      categories: [],
      inventoryRows: [],
      clientRows: [
        {
          id: 'cli_ext',
          name: 'Camila',
          phone: '04129998877',
          status: 'deudor',
          confidence: 'alta',
          gender: 'Femenino',
          notes: '',
          created_at: '2026-12-10T10:00:00.000Z',
        },
      ],
      activityRows: [
        {
          id: 'act_ext_debt',
          client_id: 'cli_ext',
          action_type: 'deuda',
          description: 'Compra fiada: Vestido Encargo ($45), Cartera Encargo ($30)',
          amount: 75,
          created_at: '2026-12-10T12:00:00.000Z',
        },
        {
          id: 'act_ext_pay',
          client_id: 'cli_ext',
          action_type: 'pago',
          description: 'Abono a deuda: Vestido Encargo ($45), Cartera Encargo ($30)',
          amount: 25,
          created_at: '2026-12-11T10:00:00.000Z',
        },
      ],
      debtRows: [
        {
          id: 'debt_ext',
          client_id: 'cli_ext',
          total_amount: 50,
          due_date: '2026-12-20',
          status: 'pendiente',
          created_at: '2026-12-10T12:00:02.000Z',
          debt_items: [
            {
              id: 'di_ext_1',
              debt_id: 'debt_ext',
              product_id: null,
              quantity: 1,
              price_at_moment: 45,
              inventory: null,
            },
            {
              id: 'di_ext_2',
              debt_id: 'debt_ext',
              product_id: null,
              quantity: 1,
              price_at_moment: 30,
              inventory: null,
            },
          ],
        },
      ],
    },
    now
  );

  assert.equal(snapshot.debts.length, 1);
  assert.equal(snapshot.debts[0].amountUsd, 50);
  assert.equal(snapshot.debts[0].paidAmountUsd, 25);
  assert.equal(snapshot.debts[0].items?.length, 2);
  assert.equal(snapshot.debts[0].items?.[0].name, 'Vestido Encargo');
  assert.equal(snapshot.debts[0].items?.[0].productId, undefined);
  assert.equal(snapshot.debts[0].items?.[1].name, 'Cartera Encargo');
  assert.equal(snapshot.debts[0].items?.[1].productId, undefined);
});
