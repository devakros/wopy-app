import test from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { executeWopyToolCall } from '../services/wopyChatTools';
import type { ChatContextSnapshot } from '../services/wopySupabase';

function createInMemorySupabaseMock() {
  const writeLog: Array<{ table: string; op: string; payload: unknown }> = [];

  const db = {
    categories: [{ id: 'cat_1', name: 'Pantalones', icon_key: 'pants' }],
    inventory: [
      {
        id: 'prod_pantalon',
        name: 'Pantalón',
        category_id: 'cat_1',
        price: 30,
        size: 'M',
        stock: 5,
        status: 'disponible',
        image_url: null,
        created_at: '2026-12-01T10:00:00.000Z',
        categories: { id: 'cat_1', name: 'Pantalones', icon_key: 'pants' },
      },
    ],
    clients: [
      {
        id: 'cli_maria',
        name: 'María',
        phone: '+584121234567',
        status: 'al_dia',
        confidence: 'alta',
        gender: 'Femenino',
        notes: '',
        created_at: '2026-12-01T10:00:00.000Z',
      },
    ],
    debts: [] as Array<Record<string, unknown>>,
    debt_items: [] as Array<Record<string, unknown>>,
    client_activity_log: [] as Array<Record<string, unknown>>,
    note_groups: [] as Array<Record<string, unknown>>,
    note_items: [] as Array<Record<string, unknown>>,
  };

  let seq = 1;

  const makeQuery = (table: keyof typeof db) => {
    let op: 'select' | 'insert' | 'update' | 'delete' = 'select';
    let payload: unknown = null;
    const filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let isSingle = false;

    const execute = async () => {
      if (op === 'select') {
        let rows = [...(db[table] as Array<Record<string, unknown>>)];
        for (const fn of filters) rows = rows.filter(fn);
        if (table === 'debts') {
          rows = rows.map((d) => ({
            ...d,
            clients: db.clients.find((c) => c.id === d.client_id) ?? null,
            debt_items: db.debt_items
              .filter((di) => di.debt_id === d.id)
              .map((di) => ({
                ...di,
                inventory: db.inventory.find((inv) => inv.id === di.product_id) ?? null,
              })),
          }));
        }
        return { data: isSingle ? (rows[0] ?? null) : rows, error: null };
      }

      if (op === 'insert') {
        writeLog.push({ table, op, payload });
        const arr = (Array.isArray(payload) ? payload : [payload]) as Array<
          Record<string, unknown>
        >;
        const inserted = arr.map((item) => {
          const row = {
            id: `${table}_${seq++}`,
            created_at: '2026-12-06T12:00:00.000Z',
            ...item,
          };
          (db[table] as Array<Record<string, unknown>>).unshift(row);
          return row;
        });
        return { data: isSingle ? inserted[0] : inserted, error: null };
      }

      if (op === 'update') {
        writeLog.push({ table, op, payload });
        const list = db[table] as Array<Record<string, unknown>>;
        const updated: Array<Record<string, unknown>> = [];
        for (let i = 0; i < list.length; i++) {
          if (filters.every((fn) => fn(list[i]))) {
            list[i] = { ...list[i], ...(payload as Record<string, unknown>) };
            updated.push(list[i]);
          }
        }
        return { data: isSingle ? (updated[0] ?? null) : updated, error: null };
      }

      return { data: [], error: null };
    };

    const builder = {
      select() {
        return builder;
      },
      insert(data: unknown) {
        op = 'insert';
        payload = data;
        return builder;
      },
      update(data: unknown) {
        op = 'update';
        payload = data;
        return builder;
      },
      delete() {
        op = 'delete';
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      neq(col: string, val: unknown) {
        filters.push((row) => row[col] !== val);
        return builder;
      },
      gt(col: string, val: number) {
        filters.push((row) => Number(row[col]) > val);
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      single() {
        isSingle = true;
        return execute();
      },
      maybeSingle() {
        isSingle = true;
        return execute();
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?: ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) {
        return execute().then(onfulfilled, onrejected);
      },
    };

    return builder;
  };

  const client = {
    from(table: keyof typeof db) {
      return makeQuery(table);
    },
  } as unknown as SupabaseClient;

  return { client, db, writeLog };
}

test('executeWopyToolCall register_debt saves per-customer custom price ($25) without altering inventory price ($30)', async () => {
  const { client, db, writeLog } = createInMemorySupabaseMock();

  const initialSnapshot: ChatContextSnapshot = {
    customers: [
      {
        id: 'cli_maria',
        name: 'María',
        whatsapp: '+584121234567',
        badgeLabel: 'Cliente al día',
        status: 'Al día',
        trustLevel: 'Alta',
        gender: 'Femenino',
        notes: '',
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ],
    products: [
      {
        id: 'prod_pantalon',
        name: 'Pantalón',
        category: 'Pantalones',
        price: 30,
        sizes: 'M',
        stock: 5,
      },
    ],
    debts: [],
    activityRows: [],
    noteGroups: [],
  };

  const result = await executeWopyToolCall(
    'register_debt',
    {
      customerName: 'María',
      amountUsd: 25,
      daysFromNow: 7,
      items: [{ productName: 'Pantalón', quantity: 1, unitPriceUsd: 25 }],
    },
    {
      supabase: client,
      snapshot: initialSnapshot,
      activeCustomerId: null,
      bcvRate: 932.09,
    }
  );

  assert.equal(result.toolResult.ok, true);
  assert.equal(result.toolResult.amountUsd, 25);
  assert.equal(result.toolResult.catalogPriceUnchanged, true);

  // 1. Debt & debt_item recorded at custom $25
  assert.equal(db.debts.length, 1);
  assert.equal(db.debts[0].total_amount, 25);
  assert.equal(db.debt_items.length, 1);
  assert.equal(db.debt_items[0].price_at_moment, 25);
  assert.equal(db.debt_items[0].product_id, 'prod_pantalon');

  // 2. Activity log records $25
  const debtLogs = db.client_activity_log.filter((a) => a.action_type === 'deuda');
  assert.equal(debtLogs.length, 1);
  assert.equal(debtLogs[0].amount, 25);

  // 3. Inventory stock deducted (5 -> 4) while catalog price stays $30 and NO price update was sent
  assert.equal(db.inventory[0].stock, 4);
  assert.equal(db.inventory[0].price, 30);
  const invUpdates = writeLog.filter((w) => w.table === 'inventory');
  assert.equal(invUpdates.length, 1);
  assert.deepEqual(invUpdates[0].payload, { stock: 4, status: 'stock_bajo' });

  // 4. Snapshot refreshed with $30 catalog price and $25 debt
  assert.equal(result.snapshot.products[0].price, 30);
  assert.equal(result.snapshot.debts[0].amountUsd, 25);
  assert.equal(result.snapshot.debts[0].items?.[0].priceUsd, 25);

  // 5. Verify register_cash_sale also honors custom per-customer price ($25) without altering inventory.price ($30)
  const saleResult = await executeWopyToolCall(
    'register_cash_sale',
    {
      customerName: 'María',
      amountUsd: 25,
      items: [{ productName: 'Pantalón', quantity: 1, unitPriceUsd: 25 }],
    },
    {
      supabase: client,
      snapshot: result.snapshot,
      activeCustomerId: 'cli_maria',
      bcvRate: 932.09,
    }
  );
  assert.equal(saleResult.toolResult.ok, true);
  assert.equal(saleResult.toolResult.totalUsd, 25);
  assert.equal(db.inventory[0].stock, 3);
  assert.equal(db.inventory[0].price, 30);
});
