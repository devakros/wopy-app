import type {
  ChatBulkPricePreviewPayload,
  ChatCollectionReminderPayload,
  ChatCriticalStockAlertPayload,
  ChatDailyFinancialReportPayload,
  ChatDebtorsRankingPayload,
  ChatInventoryItemSummary,
  ChatInventoryStockPayload,
  Customer,
  CustomerStatus,
  CustomerTrustLevel,
  DebtItem,
  InventoryStockFilter,
  ProductItem,
} from '../types/wopy';
import {
  FALLBACK_BCV_RATE,
  convertUsdToVes,
  formatDebtAmount,
  formatDebtItemsSummary,
  formatVesAmount,
  normalizeSearchText,
} from './debtLogic';
import { matchesInventoryStockFilter } from './inventoryLogic';
import { formatCardSpanishDate, toIsoDateString } from './reputationLogic';
import type { SupabaseActivityRow } from './supabaseMappers';

export function resolveEffectiveBcvRate(rate?: number | null): number {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
    ? rate
    : FALLBACK_BCV_RATE;
}

export function normalizeSpanishSearchStem(raw: string): string {
  const norm = normalizeSearchText(raw);
  if (!norm) return '';
  return norm
    .split(/\s+/)
    .map((word) => {
      if (word.length > 4 && word.endsWith('es')) {
        return word.slice(0, -2);
      }
      if (word.length > 3 && word.endsWith('s')) {
        return word.slice(0, -1);
      }
      return word;
    })
    .join(' ');
}

export function productMatchesFlexibleQuery(
  product: ProductItem,
  query: string
): boolean {
  const normQuery = normalizeSearchText(query);
  if (
    !normQuery ||
    normQuery === 'all' ||
    normQuery === 'todos' ||
    normQuery === 'todas' ||
    normQuery === 'todo'
  ) {
    return true;
  }

  const haystacks = [
    normalizeSearchText(product.name),
    normalizeSearchText(product.category),
    normalizeSpanishSearchStem(product.name),
    normalizeSpanishSearchStem(product.category),
  ];

  const stemQuery = normalizeSpanishSearchStem(query);
  if (haystacks.some((h) => h.includes(normQuery) || h.includes(stemQuery))) {
    return true;
  }

  const tokens = stemQuery.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return true;
  const combinedStem = `${haystacks[2]} ${haystacks[3]}`;
  return tokens.every((tok) => combinedStem.includes(tok));
}

export function buildWhatsappUrlWithText(
  message: string,
  phoneDigits?: string
): string {
  const cleanDigits = phoneDigits ? phoneDigits.replace(/\D/g, '') : '';
  const target = cleanDigits.length >= 7 ? cleanDigits : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function buildPersonalizedReminder(params: {
  customer: Customer;
  debts: DebtItem[];
  bcvRate?: number | null;
  storeName?: string;
  customAngle?: string;
}): ChatCollectionReminderPayload {
  const bcvRate = resolveEffectiveBcvRate(params.bcvRate);
  const storeName = params.storeName?.trim() || 'la tienda';
  const activeDebts = params.debts.filter(
    (d) =>
      Number.isFinite(d.amountUsd) &&
      d.amountUsd > 0 &&
      (d.clientId === params.customer.id ||
        normalizeSearchText(d.customerName) ===
          normalizeSearchText(params.customer.name))
  );

  const totalDebtUsd =
    Math.round(
      activeDebts.reduce((sum, d) => sum + d.amountUsd, 0) * 100
    ) / 100;
  const vesAmount = convertUsdToVes(totalDebtUsd, bcvRate);
  const usdLabel = formatDebtAmount(totalDebtUsd);
  const vesLabel = formatVesAmount(vesAmount);

  const overdueDebt = activeDebts.find((d) => d.status === 'overdue');
  const primaryDebt = overdueDebt ?? activeDebts[0];
  const maxOverdueDays = activeDebts.reduce(
    (max, d) => Math.max(max, d.overdueDays ?? 0),
    params.customer.overdueDays ?? 0
  );

  const mergedItems = activeDebts.flatMap((d) => d.items ?? []);
  const productSummary = formatDebtItemsSummary(mergedItems) || undefined;
  const dueDateLabel = primaryDebt?.dueDateLabel || 'Por definir';

  const statusLabel: CustomerStatus =
    totalDebtUsd <= 0
      ? 'Al día'
      : overdueDebt || params.customer.status === 'En mora'
        ? 'En mora'
        : 'Deudor';
  const trustLevel: CustomerTrustLevel =
    params.customer.trustLevel ?? 'Sin historial';

  const phoneDigits = params.customer.whatsapp
    ? params.customer.whatsapp.replace(/\D/g, '')
    : undefined;

  let toneLabel = 'Recordatorio amable';
  let message = '';

  const productClause = productSummary ? ` por ${productSummary}` : '';
  const dueClause =
    dueDateLabel !== 'Por definir' ? ` (fecha de pago: ${dueDateLabel})` : '';
  const extraAngle = params.customAngle?.trim()
    ? ` ${params.customAngle.trim()}`
    : '';

  if (totalDebtUsd <= 0) {
    toneLabel = 'Sin saldo pendiente';
    message = `Hola ${params.customer.name}, te saludamos de ${storeName}. Confirmamos que actualmente estás al día con tus pagos. ¡Gracias por tu preferencia!`;
  } else if (
    statusLabel === 'En mora' ||
    maxOverdueDays > 0 ||
    trustLevel === 'Baja'
  ) {
    toneLabel =
      maxOverdueDays >= 5 || trustLevel === 'Baja'
        ? 'Tono firme y directo'
        : 'Seguimiento prioritario';
    const daysText =
      maxOverdueDays === 1
        ? '1 día de atraso'
        : `${Math.max(1, maxOverdueDays)} días de atraso`;
    message = `Hola ${params.customer.name}, te escribimos de ${storeName} respecto a tu saldo vencido de $${usdLabel} USD (Ref. Bs. ${vesLabel})${productClause}, el cual presenta ${daysText}${dueClause}. Por favor confírmanos a qué hora realizas el pago o abono hoy para mantener tu cuenta al día.${extraAngle}`;
  } else if (trustLevel === 'Alta') {
    toneLabel = 'Cercano de confianza';
    message = `Hola ${params.customer.name}, ¿cómo estás? Te saludamos de ${storeName} para agradecerte siempre por tu puntualidad y recordarte con cariño tu saldo pendiente de $${usdLabel} USD (Ref. Bs. ${vesLabel})${productClause}${dueClause}. Avísanos cuando realices tu pago para actualizar tu cuenta.${extraAngle}`;
  } else {
    toneLabel = 'Recordatorio amable';
    message = `Hola ${params.customer.name}, te escribimos de ${storeName} para recordarte amablemente tu saldo pendiente de $${usdLabel} USD (Ref. Bs. ${vesLabel})${productClause}${dueClause}. Quedamos atentos cuando puedas realizar tu abono o pago.${extraAngle}`;
  }

  return {
    clientId: params.customer.id,
    customerName: params.customer.name,
    phoneDigits: phoneDigits && phoneDigits.length >= 7 ? phoneDigits : undefined,
    statusLabel,
    trustLevel,
    debtUsd: totalDebtUsd,
    vesAmount,
    bcvRate,
    dueDateLabel,
    overdueDays: maxOverdueDays > 0 ? maxOverdueDays : undefined,
    productSummary,
    toneLabel,
    message,
    whatsappUrl: buildWhatsappUrlWithText(message, phoneDigits),
  };
}

export function rankTopDebtors(
  debts: DebtItem[],
  bcvRateInput?: number | null,
  options?: { limit?: number; onlyOverdue?: boolean }
): ChatDebtorsRankingPayload {
  const bcvRate = resolveEffectiveBcvRate(bcvRateInput);
  const onlyOverdue = Boolean(options?.onlyOverdue);
  const limit = Math.max(1, Math.min(25, Math.round(options?.limit ?? 10)));

  const relevantDebts = debts.filter(
    (d) =>
      Number.isFinite(d.amountUsd) &&
      d.amountUsd > 0 &&
      (!onlyOverdue || d.status === 'overdue')
  );

  const grouped = new Map<
    string,
    {
      clientId?: string;
      customerName: string;
      totalDebtUsd: number;
      status: DebtItem['status'];
      overdueDays?: number;
      debtsCount: number;
      dueDateLabel: string;
    }
  >();

  for (const debt of relevantDebts) {
    const key = debt.clientId || normalizeSearchText(debt.customerName);
    const prev = grouped.get(key);
    if (!prev) {
      grouped.set(key, {
        clientId: debt.clientId,
        customerName: debt.customerName,
        totalDebtUsd: Math.round(debt.amountUsd * 100) / 100,
        status: debt.status,
        overdueDays: debt.overdueDays,
        debtsCount: 1,
        dueDateLabel: debt.dueDateLabel,
      });
    } else {
      const nextTotal = Math.round((prev.totalDebtUsd + debt.amountUsd) * 100) / 100;
      const isOverdue = prev.status === 'overdue' || debt.status === 'overdue';
      const maxDays = Math.max(prev.overdueDays ?? 0, debt.overdueDays ?? 0);
      grouped.set(key, {
        ...prev,
        totalDebtUsd: nextTotal,
        status: isOverdue ? 'overdue' : 'pending',
        overdueDays: maxDays > 0 ? maxDays : undefined,
        debtsCount: prev.debtsCount + 1,
        dueDateLabel:
          debt.status === 'overdue' && prev.status !== 'overdue'
            ? debt.dueDateLabel
            : prev.dueDateLabel,
      });
    }
  }

  const sorted = Array.from(grouped.values()).sort((a, b) => {
    if (b.totalDebtUsd !== a.totalDebtUsd) {
      return b.totalDebtUsd - a.totalDebtUsd;
    }
    if (a.status !== b.status) {
      return a.status === 'overdue' ? -1 : 1;
    }
    return a.customerName.localeCompare(b.customerName, 'es');
  });

  const totalPendingUsd =
    Math.round(sorted.reduce((sum, e) => sum + e.totalDebtUsd, 0) * 100) / 100;
  const totalPendingVes = convertUsdToVes(totalPendingUsd, bcvRate);

  const entries = sorted.slice(0, limit).map((item, idx) => ({
    rank: idx + 1,
    clientId: item.clientId,
    customerName: item.customerName,
    totalDebtUsd: item.totalDebtUsd,
    totalDebtVes: convertUsdToVes(item.totalDebtUsd, bcvRate),
    status: item.status,
    overdueDays: item.overdueDays,
    debtsCount: item.debtsCount,
    dueDateLabel: item.dueDateLabel,
  }));

  return {
    title: onlyOverdue ? 'Mayores deudores en mora' : 'Ranking de mayores deudores',
    totalPendingUsd,
    totalPendingVes,
    bcvRate,
    entries,
  };
}

export function buildInventoryStockDetail(
  products: ProductItem[],
  query: string,
  bcvRateInput?: number | null,
  stockFilter: InventoryStockFilter = 'all'
): ChatInventoryStockPayload {
  const bcvRate = resolveEffectiveBcvRate(bcvRateInput);
  const matches = products.filter(
    (p) =>
      productMatchesFlexibleQuery(p, query) &&
      matchesInventoryStockFilter(p, stockFilter)
  );

  let totalUnits = 0;
  const items: ChatInventoryItemSummary[] = matches.slice(0, 20).map((p) => {
    const isPreorder = Boolean(p.isPreorder);
    const stock = isPreorder ? 0 : Math.max(0, Math.round(p.stock || 0));
    if (!isPreorder) totalUnits += stock;

    const stockStatusLabel: ChatInventoryItemSummary['stockStatusLabel'] =
      isPreorder
        ? 'Pre-orden'
        : stock === 0
          ? 'Agotado'
          : stock <= 4
            ? 'Stock bajo'
            : 'Disponible';

    return {
      id: p.id,
      name: p.name,
      category: p.category,
      sizes: p.sizes || 'Única',
      stock,
      priceUsd: p.price,
      priceVes: convertUsdToVes(p.price, bcvRate),
      isPreorder,
      stockStatusLabel,
    };
  });

  return {
    query: query.trim() || 'Todo el inventario',
    bcvRate,
    totalUnits,
    items,
  };
}

export function computeBulkPriceAdjustments(
  products: ProductItem[],
  params: {
    queryOrCategory: string;
    percentChange?: number;
    fixedDeltaUsd?: number;
    bcvRate?: number | null;
    previewId?: string;
  }
): ChatBulkPricePreviewPayload {
  const bcvRate = resolveEffectiveBcvRate(params.bcvRate);
  const query = params.queryOrCategory.trim() || 'todo el inventario';
  const percent =
    typeof params.percentChange === 'number' && Number.isFinite(params.percentChange)
      ? params.percentChange
      : 0;
  const fixed =
    typeof params.fixedDeltaUsd === 'number' && Number.isFinite(params.fixedDeltaUsd)
      ? params.fixedDeltaUsd
      : 0;

  const matched = products.filter((p) => productMatchesFlexibleQuery(p, query));

  const updates = matched.map((p) => {
    const oldPriceUsd = Math.max(0, Math.round(p.price * 100) / 100);
    const adjusted = oldPriceUsd * (1 + percent / 100) + fixed;
    const newPriceUsd = Math.max(0.01, Math.round(adjusted * 100) / 100);
    return {
      productId: p.id,
      name: p.name,
      category: p.category,
      oldPriceUsd,
      newPriceUsd,
      oldPriceVes: convertUsdToVes(oldPriceUsd, bcvRate),
      newPriceVes: convertUsdToVes(newPriceUsd, bcvRate),
    };
  });

  const parts: string[] = [];
  if (percent !== 0) {
    const sign = percent > 0 ? '+' : '';
    parts.push(`${sign}${Math.round(percent * 100) / 100}%`);
  }
  if (fixed !== 0) {
    const sign = fixed > 0 ? '+' : '-';
    parts.push(`${sign}$${formatDebtAmount(Math.abs(fixed))}`);
  }

  return {
    previewId:
      params.previewId ||
      `bp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    queryLabel: query,
    adjustmentLabel: parts.join(' ') || '0%',
    bcvRate,
    updates,
    initialStatus: 'pending',
  };
}

function isActivitySameLocalDay(
  iso: string | null | undefined,
  now: Date
): boolean {
  if (!iso) return false;
  const targetDayIso = toIsoDateString(now);
  const trimmed = String(iso).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed === targetDayIso;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
}

export function buildDailyFinancialReport(params: {
  activityRows: SupabaseActivityRow[];
  debts: DebtItem[];
  bcvRate?: number | null;
  now?: Date;
}): ChatDailyFinancialReportPayload {
  const now = params.now ?? new Date();
  const bcvRate = resolveEffectiveBcvRate(params.bcvRate);

  let cashSalesUsd = 0;
  let cashSalesCount = 0;
  let collectionsPaidUsd = 0;
  let collectionsCount = 0;
  let newCreditUsd = 0;
  let newCreditCount = 0;

  for (const act of params.activityRows) {
    if (!isActivitySameLocalDay(act.created_at, now)) continue;
    const amount = Math.max(0, Number(act.amount) || 0);
    if (amount <= 0) continue;

    if (act.action_type === 'compra') {
      cashSalesUsd += amount;
      cashSalesCount += 1;
    } else if (act.action_type === 'pago') {
      collectionsPaidUsd += amount;
      collectionsCount += 1;
    } else if (act.action_type === 'deuda') {
      newCreditUsd += amount;
      newCreditCount += 1;
    }
  }

  cashSalesUsd = Math.round(cashSalesUsd * 100) / 100;
  collectionsPaidUsd = Math.round(collectionsPaidUsd * 100) / 100;
  newCreditUsd = Math.round(newCreditUsd * 100) / 100;

  const totalIncomeUsd = Math.round((cashSalesUsd + collectionsPaidUsd) * 100) / 100;
  const totalIncomeVes = convertUsdToVes(totalIncomeUsd, bcvRate);

  let pendingReceivablesUsd = 0;
  let overdueReceivablesUsd = 0;
  const activeClientKeys = new Set<string>();
  const overdueClientKeys = new Set<string>();

  for (const debt of params.debts) {
    if (!Number.isFinite(debt.amountUsd) || debt.amountUsd <= 0) continue;
    const key = debt.clientId || normalizeSearchText(debt.customerName);
    activeClientKeys.add(key);
    pendingReceivablesUsd += debt.amountUsd;
    if (debt.status === 'overdue') {
      overdueClientKeys.add(key);
      overdueReceivablesUsd += debt.amountUsd;
    }
  }

  pendingReceivablesUsd = Math.round(pendingReceivablesUsd * 100) / 100;
  overdueReceivablesUsd = Math.round(overdueReceivablesUsd * 100) / 100;

  return {
    dateLabel: formatCardSpanishDate(now),
    bcvRate,
    cashSalesUsd,
    cashSalesCount,
    collectionsPaidUsd,
    collectionsCount,
    totalIncomeUsd,
    totalIncomeVes,
    newCreditUsd,
    newCreditCount,
    pendingReceivablesUsd,
    pendingReceivablesVes: convertUsdToVes(pendingReceivablesUsd, bcvRate),
    overdueReceivablesUsd,
    overdueDebtorsCount: overdueClientKeys.size,
    activeDebtorsCount: activeClientKeys.size,
  };
}

export function buildSupplierPurchaseOrderText(
  items: Array<{
    name: string;
    sizes: string;
    stock: number;
    suggestedOrderQty: number;
  }>,
  storeName = 'Wopy'
): string {
  if (items.length === 0) {
    return `Hola, de parte de ${storeName}. Por ahora nuestro inventario está abastecido.`;
  }

  const lines = items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (${item.sizes || 'Única'}) — pedir ${item.suggestedOrderQty} und. (quedan ${item.stock})`
  );

  return `Pedido de reposición · ${storeName}\n\n${lines.join('\n')}\n\nPor favor confirmar disponibilidad y costo total.`;
}

export function findCriticalStockProducts(
  products: ProductItem[],
  thresholdInput: number,
  options?: {
    queryOrCategory?: string;
    bcvRate?: number | null;
    storeName?: string;
  }
): ChatCriticalStockAlertPayload {
  const threshold = Math.max(1, Math.round(Number.isFinite(thresholdInput) ? thresholdInput : 5));
  const bcvRate = resolveEffectiveBcvRate(options?.bcvRate);
  const storeName = options?.storeName?.trim() || 'Wopy';
  const query = options?.queryOrCategory?.trim() || '';

  const lowItems = products
    .filter((p) => {
      if (p.isPreorder) return false;
      const qty = Math.max(0, Math.round(p.stock || 0));
      if (qty >= threshold) return false;
      if (query && !productMatchesFlexibleQuery(p, query)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.stock !== b.stock) return a.stock - b.stock;
      return a.name.localeCompare(b.name, 'es');
    });

  const targetRestockLevel = Math.max(6, threshold * 2);
  const items = lowItems.map((p) => {
    const stock = Math.max(0, Math.round(p.stock || 0));
    const suggestedOrderQty = Math.max(2, targetRestockLevel - stock);
    return {
      productId: p.id,
      name: p.name,
      category: p.category,
      sizes: p.sizes || 'Única',
      stock,
      suggestedOrderQty,
      unitPriceUsd: p.price,
    };
  });

  const supplierOrderText = buildSupplierPurchaseOrderText(items, storeName);

  return {
    threshold,
    bcvRate,
    storeName,
    items,
    supplierOrderText,
    supplierWhatsappUrl: buildWhatsappUrlWithText(supplierOrderText),
  };
}
