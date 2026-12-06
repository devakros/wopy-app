import type {
  AppNotification,
  Customer,
  CustomerActivityEvent,
  CustomerGender,
  CustomerPurchaseItem,
  CustomerStatus,
  CustomerTrustLevel,
  DebtItem,
} from '../types/wopy';
import { resolveCategoryIconKind } from './inventoryLogic';

export const DEFAULT_DEMO_CUSTOMERS: Customer[] = [
  {
    id: 'cli_mariana',
    name: 'Mariana',
    whatsapp: '04129579287',
    badgeLabel: 'En mora',
    preferredSize: '38',
    notes: '',
    gender: 'Femenino',
    status: 'En mora',
    trustLevel: 'Moderada',
    overdueDays: 4,
    purchases: [
      {
        id: 'pur_m_1',
        dateGroup: 'Hoy',
        itemName: 'Zapatos Adidas',
        amountUsd: 155,
        statusLabel: '4 días en mora',
        statusTone: 'pink',
        iconType: 'shoe',
      },
      {
        id: 'pur_m_2',
        dateGroup: 'Hoy',
        itemName: 'Jean azul talla 32',
        amountUsd: 40,
        statusLabel: 'Pagado',
        statusTone: 'green',
        iconType: 'pants',
      },
      {
        id: 'pur_m_3',
        dateGroup: '10 de noviembre, 2026',
        itemName: 'Blusa blanca talla 10',
        amountUsd: 25,
        statusLabel: 'Pagado',
        statusTone: 'green',
        iconType: 'shirt',
      },
    ],
    activityLog: [
      {
        id: 'act_m_1',
        kind: 'debt',
        description: 'Saldo pendiente por Zapatos Adidas',
        amountUsd: 150,
        timestampLabel: 'Hoy · 10:15 am',
      },
      {
        id: 'act_m_2',
        kind: 'payment',
        description: 'Pagó Jean azul talla 32',
        amountUsd: 40,
        timestampLabel: 'Hoy · 9:40 am',
      },
      {
        id: 'act_m_3',
        kind: 'payment',
        description: 'Pagó Blusa blanca talla 10',
        amountUsd: 25,
        timestampLabel: '10 nov, 2026 · 4:20 pm',
      },
      {
        id: 'act_m_4',
        kind: 'created',
        description: 'Perfil de cliente creado en tienda',
        timestampLabel: '15 sep, 2026 · 11:00 am',
      },
    ],
    createdAt: '2026-09-15T11:00:00.000Z',
    updatedAt: '2026-12-04T10:15:00.000Z',
  },
  {
    id: 'cli_carlos',
    name: 'Carlos',
    whatsapp: '04145550192',
    badgeLabel: 'Deudor',
    preferredSize: 'L',
    notes: 'Prefiere camisas corte clásico.',
    gender: 'Masculino',
    status: 'Deudor',
    trustLevel: 'Moderada',
    purchases: [
      {
        id: 'pur_c_1',
        dateGroup: '30 de noviembre, 2026',
        itemName: 'Chaqueta Denim Oversize',
        amountUsd: 65,
        statusLabel: 'Deudor',
        statusTone: 'amber',
        iconType: 'hanger',
      },
    ],
    activityLog: [
      {
        id: 'act_c_1',
        kind: 'debt',
        description: 'Compra fiada: Chaqueta Denim Oversize',
        amountUsd: 65,
        timestampLabel: '30 nov, 2026 · 3:10 pm',
      },
      {
        id: 'act_c_2',
        kind: 'created',
        description: 'Perfil de cliente creado en tienda',
        timestampLabel: '30 nov, 2026 · 3:05 pm',
      },
    ],
    createdAt: '2026-11-30T15:05:00.000Z',
    updatedAt: '2026-11-30T15:10:00.000Z',
  },
  {
    id: 'cli_veronica',
    name: 'Verónica',
    whatsapp: '04245550144',
    badgeLabel: 'Deudor',
    preferredSize: 'M',
    notes: 'Le gustan los tonos neutros y lino.',
    gender: 'Femenino',
    status: 'Deudor',
    trustLevel: 'Moderada',
    purchases: [
      {
        id: 'pur_v_1',
        dateGroup: '5 de diciembre, 2026',
        itemName: 'Blusa Satinada Beige',
        amountUsd: 25,
        statusLabel: 'Deudor',
        statusTone: 'amber',
        iconType: 'hanger',
      },
    ],
    activityLog: [
      {
        id: 'act_v_1',
        kind: 'debt',
        description: 'Compra fiada: Blusa Satinada Beige',
        amountUsd: 25,
        timestampLabel: '2 dic, 2026 · 2:30 pm',
      },
      {
        id: 'act_v_2',
        kind: 'created',
        description: 'Perfil de cliente creado en tienda',
        timestampLabel: '2 dic, 2026 · 2:20 pm',
      },
    ],
    createdAt: '2026-12-02T14:20:00.000Z',
    updatedAt: '2026-12-02T14:30:00.000Z',
  },
];

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function isValidWhatsappNumber(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function inferStatusFromBadge(badgeLabel: string): CustomerStatus {
  const norm = normalizeText(badgeLabel);
  if (norm.includes('mora')) return 'En mora';
  if (norm.includes('deudor')) return 'Deudor';
  if (norm.includes('al dia') || norm.includes('pagado')) return 'Al día';
  return 'Nuevo cliente';
}

export function normalizeCustomer(raw: Customer): Customer {
  const status: CustomerStatus = raw.status ?? inferStatusFromBadge(raw.badgeLabel || '');
  const trustLevel: CustomerTrustLevel = raw.trustLevel ?? 'Sin historial';
  const gender: CustomerGender = raw.gender ?? 'Femenino';
  return {
    ...raw,
    whatsapp: raw.whatsapp || '',
    badgeLabel: raw.badgeLabel || status,
    gender,
    status,
    trustLevel,
    overdueDays: status === 'En mora' ? Math.max(1, raw.overdueDays ?? 1) : raw.overdueDays,
    purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
    activityLog: Array.isArray(raw.activityLog)
      ? raw.activityLog
      : [
          {
            id: `act_init_${raw.id}`,
            kind: 'created',
            description: 'Perfil de cliente creado en tienda',
            timestampLabel: 'Reciente',
          },
        ],
  };
}

export interface CreateCustomerInput {
  name: string;
  whatsapp?: string;
  badgeLabel?: string;
  preferredSize?: string;
  notes?: string;
  gender?: CustomerGender;
  status?: CustomerStatus;
  trustLevel?: CustomerTrustLevel;
  overdueDays?: number;
}

export interface CustomerMutationResult {
  customers: Customer[];
  customer: Customer;
  alreadyExisted: boolean;
}

export function generateCustomerId(): string {
  return `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createCustomerRecord(
  existingCustomers: Customer[],
  input: CreateCustomerInput,
  nowIso: string = new Date().toISOString()
): CustomerMutationResult {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('El nombre del cliente es obligatorio.');
  }

  const cleanWhatsapp = input.whatsapp ? normalizePhoneNumber(input.whatsapp) : '';
  const normalizedTarget = normalizeText(cleanName);

  const existing = existingCustomers.find(
    (c) => normalizeText(c.name) === normalizedTarget
  );

  if (existing) {
    const updated: Customer = {
      ...existing,
      whatsapp: cleanWhatsapp || existing.whatsapp,
      preferredSize: input.preferredSize?.trim() || existing.preferredSize,
      notes: input.notes?.trim() || existing.notes,
      gender: input.gender || existing.gender,
      updatedAt: nowIso,
    };
    return {
      customers: existingCustomers.map((c) => (c.id === existing.id ? updated : c)),
      customer: updated,
      alreadyExisted: true,
    };
  }

  const resolvedStatus: CustomerStatus =
    input.status ??
    (input.badgeLabel ? inferStatusFromBadge(input.badgeLabel) : 'Nuevo cliente');
  const resolvedTrust: CustomerTrustLevel = input.trustLevel ?? 'Sin historial';

  const created: Customer = {
    id: generateCustomerId(),
    name: cleanName,
    whatsapp: cleanWhatsapp,
    badgeLabel: input.badgeLabel?.trim() || 'Cliente nuevo',
    preferredSize: input.preferredSize?.trim() || '',
    notes: input.notes?.trim() || '',
    gender: input.gender ?? 'Femenino',
    status: resolvedStatus,
    trustLevel: resolvedTrust,
    overdueDays:
      resolvedStatus === 'En mora' ? Math.max(1, input.overdueDays ?? 1) : undefined,
    purchases: [],
    activityLog: [
      {
        id: `act_${Date.now().toString(36)}`,
        kind: 'created',
        description: 'Perfil de cliente registrado',
        timestampLabel: 'Hoy',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    customers: [created, ...existingCustomers],
    customer: created,
    alreadyExisted: false,
  };
}

export function assignCustomerWhatsapp(
  customers: Customer[],
  targetIdentifier: string | undefined,
  whatsappRaw: string,
  fallbackCustomerId?: string,
  nowIso: string = new Date().toISOString()
): { customers: Customer[]; customer: Customer } {
  const cleanWhatsapp = normalizePhoneNumber(whatsappRaw);
  if (!isValidWhatsappNumber(cleanWhatsapp)) {
    throw new Error('El número de WhatsApp no parece válido.');
  }

  let target: Customer | undefined;

  if (targetIdentifier && targetIdentifier.trim()) {
    const needle = normalizeText(targetIdentifier);
    target =
      customers.find((c) => c.id === targetIdentifier.trim()) ||
      customers.find((c) => normalizeText(c.name) === needle) ||
      customers.find((c) => normalizeText(c.name).includes(needle));
  }

  if (!target && fallbackCustomerId) {
    target = customers.find((c) => c.id === fallbackCustomerId);
  }

  if (!target && customers.length > 0) {
    target = customers[0];
  }

  if (!target) {
    throw new Error('No se encontró un cliente para asignarle ese número de WhatsApp.');
  }

  const updated: Customer = {
    ...target,
    whatsapp: cleanWhatsapp,
    updatedAt: nowIso,
  };

  return {
    customers: customers.map((c) => (c.id === target.id ? updated : c)),
    customer: updated,
  };
}

export interface UpdateCustomerInput {
  name?: string;
  whatsapp?: string;
  badgeLabel?: string;
  preferredSize?: string;
  notes?: string;
  gender?: CustomerGender;
  status?: CustomerStatus;
  trustLevel?: CustomerTrustLevel;
  overdueDays?: number;
}

export function updateCustomerRecord(
  customers: Customer[],
  customerId: string,
  updates: UpdateCustomerInput,
  nowIso: string = new Date().toISOString()
): { customers: Customer[]; customer: Customer } {
  const existing = customers.find((c) => c.id === customerId);
  if (!existing) {
    throw new Error('Cliente no encontrado.');
  }

  const nextName = updates.name !== undefined ? updates.name.trim() : existing.name;
  if (!nextName) {
    throw new Error('El nombre del cliente no puede estar vacío.');
  }

  const nextWhatsapp =
    updates.whatsapp !== undefined
      ? updates.whatsapp.trim()
        ? normalizePhoneNumber(updates.whatsapp)
        : ''
      : existing.whatsapp;

  const nextStatus = updates.status ?? existing.status;
  const nextBadgeLabel =
    updates.badgeLabel !== undefined
      ? updates.badgeLabel.trim() || 'Cliente'
      : updates.status !== undefined
        ? updates.status
        : existing.badgeLabel;

  const existingLog = existing.activityLog ?? [];
  const nextLog: CustomerActivityEvent[] = [
    {
      id: `act_upd_${Date.now().toString(36)}`,
      kind: 'updated',
      description: 'Datos del cliente actualizados',
      timestampLabel: 'Hoy',
    },
    ...existingLog,
  ];

  const updated: Customer = {
    ...existing,
    name: nextName,
    whatsapp: nextWhatsapp,
    badgeLabel: nextBadgeLabel,
    preferredSize:
      updates.preferredSize !== undefined
        ? updates.preferredSize.trim()
        : existing.preferredSize,
    notes: updates.notes !== undefined ? updates.notes.trim() : existing.notes,
    gender: updates.gender ?? existing.gender,
    status: nextStatus,
    trustLevel: updates.trustLevel ?? existing.trustLevel,
    overdueDays:
      updates.overdueDays !== undefined
        ? updates.overdueDays
        : nextStatus === 'En mora'
          ? Math.max(1, existing.overdueDays ?? 1)
          : undefined,
    activityLog: nextLog,
    updatedAt: nowIso,
  };

  return {
    customers: customers.map((c) => (c.id === customerId ? updated : c)),
    customer: updated,
  };
}

export function deleteCustomerRecord(
  customers: Customer[],
  customerId: string
): Customer[] {
  return customers.filter((c) => c.id !== customerId);
}

export function findCustomersByQuery(
  customers: Customer[],
  query: string
): Customer[] {
  const needle = normalizeText(query);
  if (!needle) return customers;
  return customers.filter((c) => {
    const haystack = [c.name, c.whatsapp, c.badgeLabel, c.preferredSize || '', c.notes || '']
      .map(normalizeText)
      .join(' ');
    return haystack.includes(needle);
  });
}

export interface CustomerFilters {
  query: string;
  gender: 'Todos' | CustomerGender;
  status: 'Todos' | CustomerStatus;
  trustLevel: 'Todas' | CustomerTrustLevel;
}

export function filterCustomersAdvanced(
  customers: Customer[],
  filters: CustomerFilters
): Customer[] {
  const needle = normalizeText(filters.query);

  return customers.filter((raw) => {
    const c = normalizeCustomer(raw);
    if (needle && !normalizeText(c.name).includes(needle)) {
      return false;
    }
    if (filters.gender !== 'Todos' && c.gender !== filters.gender) {
      return false;
    }
    if (filters.status !== 'Todos' && c.status !== filters.status) {
      return false;
    }
    if (filters.trustLevel !== 'Todas' && c.trustLevel !== filters.trustLevel) {
      return false;
    }
    return true;
  });
}

export interface CustomerFilterCounts {
  gender: Record<'Todos' | CustomerGender, number>;
  status: Record<'Todos' | CustomerStatus, number>;
  trustLevel: Record<'Todas' | CustomerTrustLevel, number>;
}

export function getCustomerFilterCounts(
  customers: Customer[],
  filters: CustomerFilters
): CustomerFilterCounts {
  const genderScope = filterCustomersAdvanced(customers, {
    ...filters,
    gender: 'Todos',
  });
  const statusScope = filterCustomersAdvanced(customers, {
    ...filters,
    status: 'Todos',
  });
  const trustScope = filterCustomersAdvanced(customers, {
    ...filters,
    trustLevel: 'Todas',
  });

  const gender: Record<'Todos' | CustomerGender, number> = {
    Todos: genderScope.length,
    Femenino: 0,
    Masculino: 0,
    Otro: 0,
  };
  for (const raw of genderScope) {
    const c = normalizeCustomer(raw);
    const g = c.gender ?? 'Femenino';
    gender[g] += 1;
  }

  const status: Record<'Todos' | CustomerStatus, number> = {
    Todos: statusScope.length,
    'Nuevo cliente': 0,
    'Al día': 0,
    Deudor: 0,
    'En mora': 0,
  };
  for (const raw of statusScope) {
    const c = normalizeCustomer(raw);
    const s = c.status ?? 'Nuevo cliente';
    status[s] += 1;
  }

  const trustLevel: Record<'Todas' | CustomerTrustLevel, number> = {
    Todas: trustScope.length,
    Alta: 0,
    Moderada: 0,
    Baja: 0,
    'Sin historial': 0,
  };
  for (const raw of trustScope) {
    const c = normalizeCustomer(raw);
    const t = c.trustLevel ?? 'Sin historial';
    trustLevel[t] += 1;
  }

  return { gender, status, trustLevel };
}

export function formatCustomersCountLabel(count: number): string {
  return count === 1 ? '1 cliente registrado' : `${count} clientes registrados`;
}

export function getCustomerDebtSummary(
  customer: Customer,
  debts: DebtItem[]
): {
  totalDebtUsd: number;
  status: CustomerStatus;
  overdueDays?: number;
} {
  const target = normalizeText(customer.name);
  const matchingDebts = debts.filter((d) => normalizeText(d.customerName) === target);

  let totalDebtUsd = 0;
  let maxOverdueDays = 0;
  let hasOverdue = false;

  for (const debt of matchingDebts) {
    if (Number.isFinite(debt.amountUsd) && debt.amountUsd > 0) {
      totalDebtUsd += debt.amountUsd;
    }
    if (debt.status === 'overdue') {
      hasOverdue = true;
      maxOverdueDays = Math.max(maxOverdueDays, debt.overdueDays ?? 1);
    }
  }

  const normalized = normalizeCustomer(customer);
  const status: CustomerStatus =
    customer.status ??
    (hasOverdue
      ? 'En mora'
      : totalDebtUsd > 0
        ? 'Deudor'
        : normalized.status ?? 'Nuevo cliente');

  return {
    totalDebtUsd: Math.round(totalDebtUsd * 100) / 100,
    status,
    overdueDays:
      status === 'En mora'
        ? Math.max(1, customer.overdueDays ?? (maxOverdueDays || 1))
        : undefined,
  };
}

export function recordPurchaseForCustomer(
  customers: Customer[],
  payload: {
    customerName: string;
    itemName: string;
    amountUsd: number;
    isOverdue?: boolean;
    overdueDays?: number;
  },
  nowIso: string = new Date().toISOString()
): Customer[] {
  const target = normalizeText(payload.customerName);
  const idx = customers.findIndex((c) => normalizeText(c.name) === target);
  if (idx === -1) return customers;

  const existing = normalizeCustomer(customers[idx]);
  const iconType = resolveCategoryIconKind(undefined, payload.itemName);

  const nextPurchase: CustomerPurchaseItem = {
    id: `pur_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    dateGroup: 'Hoy',
    itemName: payload.itemName,
    amountUsd: payload.amountUsd,
    statusLabel: payload.isOverdue
      ? `${Math.max(1, payload.overdueDays ?? 1)} días en mora`
      : 'Deudor',
    statusTone: payload.isOverdue ? 'pink' : 'amber',
    iconType,
  };

  const nextEvent: CustomerActivityEvent = {
    id: `act_pur_${Date.now().toString(36)}`,
    kind: 'purchase',
    description: `Registró compra fiada: ${payload.itemName}`,
    amountUsd: payload.amountUsd,
    timestampLabel: 'Hoy',
  };

  const nextStatus: CustomerStatus = payload.isOverdue
    ? 'En mora'
    : existing.status === 'En mora'
      ? 'En mora'
      : 'Deudor';

  const updated: Customer = {
    ...existing,
    status: nextStatus,
    badgeLabel: nextStatus,
    overdueDays:
      nextStatus === 'En mora'
        ? Math.max(existing.overdueDays ?? 1, payload.overdueDays ?? 1)
        : existing.overdueDays,
    purchases: [nextPurchase, ...(existing.purchases ?? [])],
    activityLog: [nextEvent, ...(existing.activityLog ?? [])],
    updatedAt: nowIso,
  };

  return customers.map((c, i) => (i === idx ? updated : c));
}

export function buildCustomerNotifications(customers: Customer[]): AppNotification[] {
  const notifications: AppNotification[] = [];

  for (const customer of customers) {
    if (!customer.whatsapp) {
      notifications.push({
        id: `missing_wa_${customer.id}`,
        title: `Falta WhatsApp de ${customer.name}`,
        description: 'Agrega su número para enviarle novedades de la tienda.',
        timeAgo: 'Reciente',
        isRead: false,
        kind: 'customer',
        customerId: customer.id,
        createdAt: customer.createdAt,
      });
    }
  }

  return notifications;
}
