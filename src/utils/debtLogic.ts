import type { Customer, DebtItem, DebtLineItem, DebtStatus, ProductItem } from '../types/wopy';

export const BCV_API_URL = 'https://ve.dolarapi.com/v1/dolares/oficial';
export const FALLBACK_BCV_RATE = 932.09;

export type DebtFilterTab = 'all' | 'overdue';

export interface BcvRateState {
  rate: number;
  updatedAt: string;
  source: 'live' | 'cache' | 'fallback';
}

export interface InventorySuggestion {
  id: string;
  name: string;
  priceUsd: number;
  stock?: number;
  isPreorder?: boolean;
  category?: string;
  iconKey?: ProductItem['iconKey'];
  imageUrl?: string;
}

export const SIMULATED_INVENTORY_PRODUCTS: InventorySuggestion[] = [
  { id: 'inv_jean_blanco', name: 'Jean Blanco talla 32', priceUsd: 130 },
  { id: 'inv_blusa_satinada', name: 'Blusa Satinada Beige', priceUsd: 45 },
  { id: 'inv_chaqueta_denim', name: 'Chaqueta Denim Oversize', priceUsd: 85 },
  { id: 'inv_vestido_midi', name: 'Vestido Midi Floral', priceUsd: 60 },
];

export interface CustomerSuggestion {
  id: string;
  name: string;
  whatsapp?: string;
}

export interface CustomerReputation {
  label: string;
  tone: 'green' | 'amber' | 'pink';
}

export const DEFAULT_DEMO_DEBTS: DebtItem[] = [
  {
    id: 'debt_mariana',
    customerName: 'Mariana',
    amountUsd: 150,
    dueDateLabel: '15 de septiembre',
    status: 'overdue',
    overdueDays: 4,
    createdAt: '2026-09-15T10:00:00.000Z',
  },
  {
    id: 'debt_carlos',
    customerName: 'Carlos',
    amountUsd: 65,
    dueDateLabel: '30 de noviembre',
    status: 'pending',
    createdAt: '2026-11-30T10:00:00.000Z',
  },
  {
    id: 'debt_veronica',
    customerName: 'Verónica',
    amountUsd: 25,
    dueDateLabel: '5 de Diciembre',
    status: 'pending',
    createdAt: '2026-12-05T10:00:00.000Z',
  },
];

const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function filterDebtsByQuery(debts: DebtItem[], query: string): DebtItem[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return debts;
  return debts.filter((debt) =>
    normalizeSearchText(debt.customerName).includes(normalized)
  );
}

export function filterDebts(
  debts: DebtItem[],
  options: { statusFilter: DebtFilterTab; query: string }
): DebtItem[] {
  const byStatus =
    options.statusFilter === 'overdue'
      ? debts.filter((debt) => debt.status === 'overdue')
      : debts;
  return filterDebtsByQuery(byStatus, options.query);
}

export interface DebtStats {
  totalAmountUsd: number;
  overdueCount: number;
  totalCount: number;
}

export function calculateDebtStats(debts: DebtItem[]): DebtStats {
  let totalAmountUsd = 0;
  let overdueCount = 0;

  for (const debt of debts) {
    if (Number.isFinite(debt.amountUsd) && debt.amountUsd > 0) {
      totalAmountUsd += debt.amountUsd;
    }
    if (debt.status === 'overdue') {
      overdueCount += 1;
    }
  }

  return {
    totalAmountUsd: Math.round(totalAmountUsd * 100) / 100,
    overdueCount,
    totalCount: debts.length,
  };
}

export function formatDebtAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  const rounded = Math.round(amount * 100) / 100;
  const [intPart, decPart] = rounded.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (decPart && Number(decPart) > 0) {
    return `${formattedInt},${decPart.padEnd(2, '0').slice(0, 2)}`;
  }
  return formattedInt;
}

export function formatVesAmount(amountVes: number): string {
  if (!Number.isFinite(amountVes) || amountVes <= 0) return '0,00';
  const fixed = amountVes.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedInt},${decPart}`;
}

export function convertUsdToVes(amountUsd: number, bcvRate: number): number {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || !Number.isFinite(bcvRate) || bcvRate <= 0) {
    return 0;
  }
  return Math.round(amountUsd * bcvRate * 100) / 100;
}

export function parseBcvApiResponse(payload: unknown): number | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const candidates = [record.promedio, record.venta, record.compra];
  for (const value of candidates) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return Math.round(value * 10000) / 10000;
    }
  }
  return null;
}

export function formatSpanishDueDate(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const monthIndex = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const monthName = SPANISH_MONTHS[monthIndex];
    if (monthName && day >= 1 && day <= 31) {
      return `${day} de ${monthName}`;
    }
  }
  return trimmed;
}

const SPANISH_ABBREVIATED_MONTHS = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sep.',
  'oct.',
  'nov.',
  'dic.',
];

const SPANISH_MONTH_TO_ABBR: Record<string, string> = {
  enero: 'ene.',
  ene: 'ene.',
  febrero: 'feb.',
  feb: 'feb.',
  marzo: 'mar.',
  mar: 'mar.',
  abril: 'abr.',
  abr: 'abr.',
  mayo: 'may.',
  may: 'may.',
  junio: 'jun.',
  jun: 'jun.',
  julio: 'jul.',
  jul: 'jul.',
  agosto: 'ago.',
  ago: 'ago.',
  septiembre: 'sep.',
  setiembre: 'sep.',
  sept: 'sep.',
  sep: 'sep.',
  octubre: 'oct.',
  oct: 'oct.',
  noviembre: 'nov.',
  nov: 'nov.',
  diciembre: 'dic.',
  dic: 'dic.',
};

export function formatAbbreviatedSpanishDate(
  dateLabel: string,
  rawIso?: string | null
): string {
  const trimmedIso = rawIso?.trim() ?? '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedIso);
  if (isoMatch) {
    const monthIndex = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const abbr = SPANISH_ABBREVIATED_MONTHS[monthIndex];
    if (abbr && day >= 1 && day <= 31) {
      return `${day} de ${abbr}`;
    }
  }

  const trimmed = dateLabel.trim();
  if (!trimmed) return '';

  const labelIsoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (labelIsoMatch) {
    const monthIndex = Number(labelIsoMatch[2]) - 1;
    const day = Number(labelIsoMatch[3]);
    const abbr = SPANISH_ABBREVIATED_MONTHS[monthIndex];
    if (abbr && day >= 1 && day <= 31) {
      return `${day} de ${abbr}`;
    }
  }

  const textMatch = /^(\d{1,2})\s+de\s+([a-záéíóúñ]+)\.?$/i.exec(trimmed);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthKey = normalizeSearchText(textMatch[2]);
    const abbr = SPANISH_MONTH_TO_ABBR[monthKey];
    if (abbr && day >= 1 && day <= 31) {
      return `${day} de ${abbr}`;
    }
  }

  return trimmed;
}

export function computeDebtStatusFromDate(
  dueDateInput: string | undefined,
  now = new Date()
): { status: DebtStatus; overdueDays?: number } {
  const trimmed = dueDateInput?.trim() ?? '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!isoMatch) {
    return { status: 'pending' };
  }

  const dueUtcMs = Date.UTC(
    Number(isoMatch[1]),
    Number(isoMatch[2]) - 1,
    Number(isoMatch[3])
  );
  const todayUtcMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  if (dueUtcMs < todayUtcMs) {
    const diffDays = Math.max(1, Math.round((todayUtcMs - dueUtcMs) / 86_400_000));
    return { status: 'overdue', overdueDays: diffDays };
  }

  return { status: 'pending' };
}

export interface CreateDebtInput {
  customerName: string;
  amountUsd: number;
  dueDateInput?: string;
  items?: DebtLineItem[];
  status?: DebtStatus;
  overdueDays?: number;
}

export function createDebtRecord(
  existing: DebtItem[],
  input: CreateDebtInput,
  now = new Date()
): DebtItem[] {
  const customerName = input.customerName.trim();
  const amountUsd = Math.round(input.amountUsd * 100) / 100;
  const rawDate = input.dueDateInput?.trim() ?? '';
  const dueDateLabel = rawDate ? formatSpanishDueDate(rawDate) : 'Por definir';

  if (!customerName || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    throw new Error('Completa el nombre y un monto válido en USD.');
  }

  const derived = computeDebtStatusFromDate(rawDate, now);
  const resolvedStatus: DebtStatus = input.status ?? derived.status;
  const resolvedOverdueDays =
    resolvedStatus === 'overdue'
      ? Math.max(1, Math.round(input.overdueDays ?? derived.overdueDays ?? 1))
      : undefined;

  const cleanedItems = (input.items ?? [])
    .map((item) => ({
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity || 1)),
    }))
    .filter((item) => item.name.length > 0);

  const created: DebtItem = {
    id: `debt_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    customerName,
    amountUsd,
    dueDateLabel,
    status: resolvedStatus,
    overdueDays: resolvedOverdueDays,
    items: cleanedItems.length > 0 ? cleanedItems : undefined,
    createdAt: now.toISOString(),
  };

  return [created, ...existing];
}

export function formatDebtCountLabel(count: number): string {
  return count === 1 ? '1 deudor registrado' : `${count} deudores registrados`;
}

export function formatOverdueBadgeLabel(overdueDays?: number): string {
  const days = Math.max(1, Math.round(overdueDays || 1));
  return days === 1 ? 'En mora 1 día' : `En mora ${days} días`;
}

export function formatProductsCountLabel(count: number): string {
  const safe = Math.max(1, Math.round(count || 1));
  return safe === 1 ? '1 producto' : `${safe} productos`;
}

export function formatDebtItemsSummary(items?: DebtLineItem[]): string {
  if (!items || items.length === 0) return '';
  const labels = items
    .map((item) => {
      const cleanName = item.name.trim();
      if (!cleanName) return '';
      return item.quantity > 1 ? `${cleanName} (x${item.quantity})` : cleanName;
    })
    .filter(Boolean);
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} y ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} y ${labels[labels.length - 1]}`;
}

export function findCustomerPhoneDigits(
  customers: Customer[],
  customerName: string,
  clientId?: string
): string | undefined {
  if (clientId) {
    const byId = customers.find((c) => c.id === clientId);
    if (byId?.whatsapp) {
      const idDigits = byId.whatsapp.replace(/\D/g, '');
      if (idDigits.length >= 7) return idDigits;
    }
  }
  const target = normalizeSearchText(customerName);
  if (!target) return undefined;
  const matched = customers.find((c) => {
    const normalizedCustomer = normalizeSearchText(c.name);
    return (
      normalizedCustomer === target ||
      normalizedCustomer.startsWith(`${target} `) ||
      target.startsWith(`${normalizedCustomer} `)
    );
  });
  if (!matched?.whatsapp) return undefined;
  const digits = matched.whatsapp.replace(/\D/g, '');
  return digits.length >= 7 ? digits : undefined;
}

export function buildWhatsAppReminderMessage(
  debt: DebtItem,
  bcvRate: number
): string {
  const usdLabel = formatDebtAmount(debt.amountUsd);
  const vesLabel = formatVesAmount(convertUsdToVes(debt.amountUsd, bcvRate));
  const productsSummary = formatDebtItemsSummary(debt.items);
  if (productsSummary) {
    return `Hola ${debt.customerName}, te escribo de la tienda para recordarte tu saldo pendiente de $${usdLabel} USD (Ref. Bs. ${vesLabel}) por ${productsSummary}, con fecha de pago ${debt.dueDateLabel}.`;
  }
  return `Hola ${debt.customerName}, te escribo de la tienda para recordarte tu saldo pendiente de $${usdLabel} USD (Ref. Bs. ${vesLabel}) con fecha de pago ${debt.dueDateLabel}.`;
}

export function buildWhatsAppReminderUrl(
  debt: DebtItem,
  bcvRate: number,
  phoneDigits?: string
): string {
  const message = buildWhatsAppReminderMessage(debt, bcvRate);
  const cleanDigits = phoneDigits ? phoneDigits.replace(/\D/g, '') : '';
  const target = cleanDigits.length >= 7 ? cleanDigits : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function buildCustomerDirectory(
  customers: Customer[],
  debts: DebtItem[]
): CustomerSuggestion[] {
  const seen = new Set<string>();
  const result: CustomerSuggestion[] = [];

  for (const customer of customers) {
    const key = normalizeSearchText(customer.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: customer.id,
      name: customer.name.trim(),
      whatsapp: customer.whatsapp,
    });
  }

  for (const debt of debts) {
    const key = normalizeSearchText(debt.customerName);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `debt_cust_${debt.id}`,
      name: debt.customerName.trim(),
    });
  }

  return result;
}

export function filterCustomerSuggestions(
  directory: CustomerSuggestion[],
  query: string
): CustomerSuggestion[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return directory;
  return directory.filter((entry) =>
    normalizeSearchText(entry.name).includes(normalized)
  );
}

export function getCustomerReputation(
  customerName: string,
  debts: DebtItem[],
  customers: Customer[]
): CustomerReputation | null {
  const target = normalizeSearchText(customerName);
  if (!target) return null;

  const matchingDebts = debts.filter(
    (debt) => normalizeSearchText(debt.customerName) === target
  );
  const matchingCustomer = customers.find(
    (customer) => normalizeSearchText(customer.name) === target
  );

  if (matchingDebts.some((debt) => debt.status === 'overdue')) {
    return {
      label: 'Confianza: En mora',
      tone: 'pink',
    };
  }

  if (matchingDebts.length > 0) {
    return {
      label: 'Confianza: Moderada',
      tone: 'green',
    };
  }

  if (matchingCustomer) {
    return {
      label: 'Confianza: Alta',
      tone: 'green',
    };
  }

  return null;
}

export function getInventoryCatalog(
  storeProducts: ProductItem[] = [],
  allowFallback = true
): InventorySuggestion[] {
  if (storeProducts.length === 0) {
    return allowFallback ? [...SIMULATED_INVENTORY_PRODUCTS] : [];
  }

  const seen = new Set<string>();
  const catalog: InventorySuggestion[] = [];

  for (const prod of storeProducts) {
    const key = normalizeSearchText(prod.name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    catalog.push({
      id: prod.id,
      name: prod.name.trim(),
      priceUsd: prod.price,
      stock: prod.stock,
      isPreorder: prod.isPreorder,
      category: prod.category,
      iconKey: prod.iconKey,
      imageUrl: prod.imageUrl,
    });
  }

  return catalog;
}

export function filterInventorySuggestions(
  catalog: InventorySuggestion[],
  query: string
): InventorySuggestion[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return catalog;
  return catalog.filter((item) =>
    normalizeSearchText(item.name).includes(normalized)
  );
}

export function calculatePricedRowsTotal(
  rows: Array<{ priceUsd?: number; quantity: number }>
): number {
  let sum = 0;
  for (const row of rows) {
    if (typeof row.priceUsd === 'number' && Number.isFinite(row.priceUsd) && row.priceUsd > 0) {
      const qty = Math.max(1, Math.round(row.quantity || 1));
      sum += row.priceUsd * qty;
    }
  }
  return Math.round(sum * 100) / 100;
}

export function parseEditablePriceInput(raw: string): number | undefined {
  const cleaned = raw.replace(',', '.').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num * 100) / 100;
}

export interface OperationPricingInputItem {
  productId?: string;
  name: string;
  quantity: number;
  explicitUnitPriceUsd?: number;
  catalogPriceUsd?: number;
}

export interface ResolvedPricedItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPriceUsd: number;
  catalogPriceUsd?: number;
  isCustomPrice: boolean;
}

export interface ResolveOperationPricingResult {
  items: ResolvedPricedItem[];
  totalUsd: number;
}

function roundUsd2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveOperationPricing(params: {
  items: OperationPricingInputItem[];
  providedTotalUsd?: number;
}): ResolveOperationPricingResult {
  const providedTotal =
    typeof params.providedTotalUsd === 'number' &&
    Number.isFinite(params.providedTotalUsd) &&
    params.providedTotalUsd > 0
      ? roundUsd2(params.providedTotalUsd)
      : 0;

  let anyExplicit = false;
  let allHaveUnitPrice = params.items.length > 0;
  let catalogTotal = 0;

  const working = params.items.map((item) => {
    const qty = Math.max(1, Math.round(item.quantity || 1));
    const hasExplicit =
      typeof item.explicitUnitPriceUsd === 'number' &&
      Number.isFinite(item.explicitUnitPriceUsd) &&
      item.explicitUnitPriceUsd > 0;
    const catalogPrice =
      typeof item.catalogPriceUsd === 'number' &&
      Number.isFinite(item.catalogPriceUsd) &&
      item.catalogPriceUsd >= 0
        ? roundUsd2(item.catalogPriceUsd)
        : undefined;

    if (hasExplicit) anyExplicit = true;
    if (catalogPrice !== undefined) {
      catalogTotal += catalogPrice * qty;
    }

    const unitPriceUsd = hasExplicit
      ? roundUsd2(item.explicitUnitPriceUsd as number)
      : catalogPrice ?? 0;

    if (unitPriceUsd <= 0) {
      allHaveUnitPrice = false;
    }

    const isCustomPrice =
      hasExplicit &&
      (catalogPrice === undefined || Math.abs(unitPriceUsd - catalogPrice) > 0.001);

    return {
      productId: item.productId,
      name: item.name,
      quantity: qty,
      unitPriceUsd,
      catalogPriceUsd: catalogPrice,
      isCustomPrice,
      hasExplicit,
    };
  });

  catalogTotal = roundUsd2(catalogTotal);
  const computedTotal = roundUsd2(
    working.reduce((sum, row) => sum + row.unitPriceUsd * row.quantity, 0)
  );

  // If explicit per-item unit price(s) were given and cover all items,
  // don't let an accidental catalog-matching providedTotal override the custom price.
  if (anyExplicit && allHaveUnitPrice) {
    const shouldPreferComputed =
      providedTotal <= 0 ||
      Math.abs(providedTotal - computedTotal) <= 0.01 ||
      (catalogTotal > 0 && Math.abs(providedTotal - catalogTotal) <= 0.01);

    if (shouldPreferComputed) {
      return {
        items: working.map(({ hasExplicit: _h, ...rest }) => rest),
        totalUsd: computedTotal,
      };
    }
  }

  // Single item where the merchant specified a custom total amountUsd without explicit unitPriceUsd
  if (working.length === 1 && !working[0].hasExplicit && providedTotal > 0) {
    const single = working[0];
    const unit = roundUsd2(providedTotal / single.quantity);
    const isCustom =
      single.catalogPriceUsd === undefined ||
      Math.abs(unit - single.catalogPriceUsd) > 0.001;
    return {
      items: [
        {
          productId: single.productId,
          name: single.name,
          quantity: single.quantity,
          unitPriceUsd: unit,
          catalogPriceUsd: single.catalogPriceUsd,
          isCustomPrice: isCustom,
        },
      ],
      totalUsd: providedTotal,
    };
  }

  // Multiple items without explicit unitPriceUsd, or explicit providedTotal overrides catalog sum
  if (providedTotal > 0) {
    if (computedTotal > 0 && Math.abs(providedTotal - computedTotal) > 0.01 && !anyExplicit) {
      const ratio = providedTotal / computedTotal;
      const adjusted = working.map(({ hasExplicit: _h, ...rest }) => {
        const scaled = roundUsd2(rest.unitPriceUsd * ratio);
        return {
          ...rest,
          unitPriceUsd: scaled,
          isCustomPrice:
            rest.catalogPriceUsd === undefined ||
            Math.abs(scaled - rest.catalogPriceUsd) > 0.001,
        };
      });
      return {
        items: adjusted,
        totalUsd: providedTotal,
      };
    }

    return {
      items: working.map(({ hasExplicit: _h, ...rest }) => rest),
      totalUsd: providedTotal,
    };
  }

  return {
    items: working.map(({ hasExplicit: _h, ...rest }) => rest),
    totalUsd: computedTotal,
  };
}

