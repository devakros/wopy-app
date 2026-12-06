import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEMO_CUSTOMERS,
  assignCustomerWhatsapp,
  buildCustomerNotifications,
  createCustomerRecord,
  deleteCustomerRecord,
  filterCustomersAdvanced,
  findCustomersByQuery,
  getCustomerDebtSummary,
  getCustomerFilterCounts,
  isValidWhatsappNumber,
  normalizePhoneNumber,
  recordPurchaseForCustomer,
  updateCustomerRecord,
} from './customerLogic';
import { DEFAULT_DEMO_DEBTS } from './debtLogic';

test('createCustomerRecord creates a new customer with Nuevo cliente default status', () => {
  const res = createCustomerRecord([], { name: 'Verónica' }, '2026-12-02T10:00:00.000Z');
  assert.equal(res.alreadyExisted, false);
  assert.equal(res.customers.length, 1);
  assert.equal(res.customer.name, 'Verónica');
  assert.equal(res.customer.whatsapp, '');
  assert.equal(res.customer.badgeLabel, 'Cliente nuevo');
  assert.equal(res.customer.status, 'Nuevo cliente');
});

test('createCustomerRecord matches existing customer accent-insensitively', () => {
  const first = createCustomerRecord([], { name: 'Verónica' }, '2026-12-02T10:00:00.000Z');
  const second = createCustomerRecord(
    first.customers,
    { name: 'Veronica', notes: 'Busca vestido midi' },
    '2026-12-02T10:05:00.000Z'
  );
  assert.equal(second.alreadyExisted, true);
  assert.equal(second.customers.length, 1);
  assert.equal(second.customer.notes, 'Busca vestido midi');
});

test('assignCustomerWhatsapp assigns phone number to active customer contextually', () => {
  const first = createCustomerRecord([], { name: 'Verónica' }, '2026-12-02T10:00:00.000Z');
  const updated = assignCustomerWhatsapp(
    first.customers,
    'Veronica',
    '04129579287',
    first.customer.id,
    '2026-12-02T10:01:00.000Z'
  );
  assert.equal(updated.customer.name, 'Verónica');
  assert.equal(updated.customer.whatsapp, '04129579287');
  assert.equal(updated.customers[0].whatsapp, '04129579287');
});

test('assignCustomerWhatsapp falls back to fallbackCustomerId when name omitted', () => {
  const c1 = createCustomerRecord([], { name: 'Camila' }, '2026-12-02T09:00:00.000Z');
  const c2 = createCustomerRecord(c1.customers, { name: 'Verónica' }, '2026-12-02T10:00:00.000Z');
  const updated = assignCustomerWhatsapp(
    c2.customers,
    undefined,
    '0412-957-9287',
    c2.customer.id
  );
  assert.equal(updated.customer.id, c2.customer.id);
  assert.equal(updated.customer.whatsapp, '04129579287');
});

test('normalizePhoneNumber and isValidWhatsappNumber handle formatting', () => {
  assert.equal(normalizePhoneNumber(' +58 412-957 9287 '), '+584129579287');
  assert.equal(isValidWhatsappNumber('04129579287'), true);
  assert.equal(isValidWhatsappNumber('123'), false);
});

test('updateCustomerRecord and deleteCustomerRecord mutate cleanly', () => {
  const c1 = createCustomerRecord([], { name: 'Verónica' });
  const edited = updateCustomerRecord(c1.customers, c1.customer.id, {
    name: 'Verónica Pérez',
    whatsapp: '04129579287',
    preferredSize: 'M',
    badgeLabel: 'Cliente VIP',
    status: 'Al día',
    trustLevel: 'Alta',
  });
  assert.equal(edited.customer.name, 'Verónica Pérez');
  assert.equal(edited.customer.preferredSize, 'M');
  assert.equal(edited.customer.badgeLabel, 'Cliente VIP');
  assert.equal(edited.customer.status, 'Al día');
  assert.equal(edited.customer.trustLevel, 'Alta');

  const remaining = deleteCustomerRecord(edited.customers, c1.customer.id);
  assert.equal(remaining.length, 0);
});

test('findCustomersByQuery filters accent-insensitively and buildCustomerNotifications flags missing WhatsApp', () => {
  const c1 = createCustomerRecord([], { name: 'Verónica' });
  const c2 = createCustomerRecord(c1.customers, { name: 'Sofía', whatsapp: '04141234567' });

  const results = findCustomersByQuery(c2.customers, 'veronica');
  assert.equal(results.length, 1);
  assert.equal(results[0].name, 'Verónica');

  const notifs = buildCustomerNotifications(c2.customers);
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].customerId, c1.customer.id);
});

test('filterCustomersAdvanced filters by query, gender, status, and trustLevel', () => {
  assert.equal(DEFAULT_DEMO_CUSTOMERS.length, 3);
  const onlyOverdue = filterCustomersAdvanced(DEFAULT_DEMO_CUSTOMERS, {
    query: '',
    gender: 'Todos',
    status: 'En mora',
    trustLevel: 'Todas',
  });
  assert.equal(onlyOverdue.length, 1);
  assert.equal(onlyOverdue[0].name, 'Mariana');

  const onlyMale = filterCustomersAdvanced(DEFAULT_DEMO_CUSTOMERS, {
    query: '',
    gender: 'Masculino',
    status: 'Todos',
    trustLevel: 'Todas',
  });
  assert.equal(onlyMale.length, 1);
  assert.equal(onlyMale[0].name, 'Carlos');
});

test('getCustomerDebtSummary and recordPurchaseForCustomer stay synchronized', () => {
  const mariana = DEFAULT_DEMO_CUSTOMERS[0];
  const summary = getCustomerDebtSummary(mariana, DEFAULT_DEMO_DEBTS);
  assert.equal(summary.totalDebtUsd, 150);
  assert.equal(summary.status, 'En mora');
  assert.equal(summary.overdueDays, 4);

  const updatedList = recordPurchaseForCustomer(DEFAULT_DEMO_CUSTOMERS, {
    customerName: 'Verónica',
    itemName: 'Vestido Midi Floral',
    amountUsd: 60,
  });
  const veronica = updatedList.find((c) => c.name === 'Verónica')!;
  assert.equal(veronica.purchases?.[0].itemName, 'Vestido Midi Floral');
  assert.equal(veronica.activityLog?.[0].amountUsd, 60);
});

test('getCustomerFilterCounts computes dynamic category counts across filters', () => {
  const counts = getCustomerFilterCounts(DEFAULT_DEMO_CUSTOMERS, {
    query: '',
    gender: 'Todos',
    status: 'Todos',
    trustLevel: 'Todas',
  });
  assert.equal(counts.gender.Todos, 3);
  assert.equal(counts.gender.Femenino, 2);
  assert.equal(counts.gender.Masculino, 1);
  assert.equal(counts.status.Todos, 3);
  assert.equal(counts.status['Nuevo cliente'], 0);
  assert.equal(counts.status.Deudor, 2);
  assert.equal(counts.status['En mora'], 1);
  assert.equal(counts.trustLevel.Moderada, 3);
});

test('recordPurchaseForCustomer assigns category-matched iconType automatically', () => {
  let list = recordPurchaseForCustomer(DEFAULT_DEMO_CUSTOMERS, {
    customerName: 'Mariana',
    itemName: 'Reloj Casio Dorado',
    amountUsd: 95,
  });
  let mariana = list.find((c) => c.name === 'Mariana')!;
  assert.equal(mariana.purchases?.[0].iconType, 'watch');

  list = recordPurchaseForCustomer(list, {
    customerName: 'Mariana',
    itemName: 'Perfume Vainilla 100ml',
    amountUsd: 50,
  });
  mariana = list.find((c) => c.name === 'Mariana')!;
  assert.equal(mariana.purchases?.[0].iconType, 'perfume');

  list = recordPurchaseForCustomer(list, {
    customerName: 'Mariana',
    itemName: 'Cartera Negra Cuero',
    amountUsd: 70,
  });
  mariana = list.find((c) => c.name === 'Mariana')!;
  assert.equal(mariana.purchases?.[0].iconType, 'bag');
});

