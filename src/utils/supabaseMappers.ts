import type {
  CategoryIconKind,
  CategoryItem,
  ChecklistNoteItem,
  Customer,
  CustomerActivityEvent,
  CustomerGender,
  CustomerPurchaseItem,
  CustomerStatus,
  CustomerTrustLevel,
  DebtItem,
  DebtLineItem,
  NoteGroup,
  ProductItem,
} from '../types/wopy';
import {
  computeDebtStatusFromDate,
  formatSpanishDueDate,
  normalizeSearchText,
} from './debtLogic';
import { resolveCategoryIconKind } from './inventoryLogic';
import { sortNoteGroups } from './notesLogic';

export type SupabaseIconKey =
  | 'shoe'
  | 'shirt'
  | 'pants'
  | 'cap'
  | 'perfume'
  | 'watch'
  | 'bag'
  | 'generic';

export type SupabaseClientStatus =
  | 'nuevo_cliente'
  | 'al_dia'
  | 'deudor'
  | 'en_mora';

export type SupabaseConfidence =
  | 'alta'
  | 'moderada'
  | 'baja'
  | 'sin_historial';

export type SupabaseInventoryStatus =
  | 'agotado'
  | 'stock_bajo'
  | 'disponible'
  | 'pre_orden';

export type SupabaseDebtStatus = 'pendiente' | 'en_mora' | 'pagada' | 'archivada';

export type SupabaseActionType =
  | 'creacion'
  | 'compra'
  | 'deuda'
  | 'pago'
  | 'edicion';

export interface SupabaseCategoryRow {
  id: string;
  name: string;
  icon_key: string | null;
  created_at?: string | null;
}

export interface SupabaseInventoryRow {
  id: string;
  name: string;
  category_id: string | null;
  price: number | string | null;
  size: string | null;
  stock: number | null;
  status: string | null;
  image_url: string | null;
  created_at?: string | null;
  categories?: SupabaseCategoryRow | null;
}

export interface SupabaseClientRow {
  id: string;
  name: string;
  phone: string | null;
  status: string | null;
  confidence: string | null;
  gender: string | null;
  notes: string | null;
  created_at?: string | null;
}

export interface SupabaseActivityRow {
  id: string;
  client_id: string;
  action_type: string | null;
  description: string | null;
  amount: number | string | null;
  created_at?: string | null;
}

export interface SupabaseDebtItemRow {
  id: string;
  debt_id: string;
  product_id: string | null;
  quantity: number | null;
  price_at_moment: number | string | null;
  inventory?: {
    id: string;
    name: string;
    price: number | string | null;
    category_id?: string | null;
    categories?: SupabaseCategoryRow | null;
  } | null;
}

export interface SupabaseDebtRow {
  id: string;
  client_id: string;
  total_amount: number | string | null;
  due_date: string | null;
  status: string | null;
  created_at?: string | null;
  clients?: {
    id: string;
    name: string;
    phone?: string | null;
    status?: string | null;
  } | null;
  debt_items?: SupabaseDebtItemRow[] | null;
}

export interface SupabaseNoteGroupRow {
  id: string;
  title: string;
  position: number | null;
  created_at?: string | null;
}

export interface SupabaseNoteItemRow {
  id: string;
  group_id: string;
  text: string;
  is_completed: boolean | null;
  position: number | null;
  created_at?: string | null;
}

export interface WorkspaceSnapshot {
  categories: CategoryItem[];
  products: ProductItem[];
  customers: Customer[];
  debts: DebtItem[];
  archivedDebts: DebtItem[];
  noteGroups: NoteGroup[];
}

export function toSupabaseIconKey(kind: CategoryIconKind): SupabaseIconKey {
  if (kind === 'hat') return 'cap';
  if (kind === 'tag') return 'generic';
  return kind;
}

export function fromSupabaseIconKey(iconKey?: string | null): CategoryIconKind {
  switch (iconKey) {
    case 'shoe':
    case 'shirt':
    case 'pants':
    case 'perfume':
    case 'watch':
    case 'bag':
      return iconKey;
    case 'cap':
    case 'hat':
      return 'hat';
    case 'generic':
    case 'tag':
    default:
      return 'tag';
  }
}

export function detectSupabaseCategoryIconKey(
  categoryName: string
): SupabaseIconKey {
  const kind = resolveCategoryIconKind(categoryName);
  return toSupabaseIconKey(kind);
}

export function computeInventoryDbStatus(
  stock: number,
  isPreorder = false
): SupabaseInventoryStatus {
  if (isPreorder) return 'pre_orden';
  const qty = Math.max(0, Math.round(Number.isFinite(stock) ? stock : 0));
  if (qty === 0) return 'agotado';
  if (qty <= 4) return 'stock_bajo';
  return 'disponible';
}

export function toSupabaseClientStatus(
  status?: CustomerStatus
): SupabaseClientStatus {
  switch (status) {
    case 'Al día':
      return 'al_dia';
    case 'Deudor':
      return 'deudor';
    case 'En mora':
      return 'en_mora';
    case 'Nuevo cliente':
    default:
      return 'nuevo_cliente';
  }
}

export function fromSupabaseClientStatus(
  raw?: string | null
): CustomerStatus {
  switch (raw) {
    case 'al_dia':
    case 'Al día':
      return 'Al día';
    case 'deudor':
    case 'Deudor':
      return 'Deudor';
    case 'en_mora':
    case 'En mora':
      return 'En mora';
    case 'nuevo_cliente':
    case 'Nuevo cliente':
    default:
      return 'Nuevo cliente';
  }
}

export function toSupabaseConfidence(
  trustLevel?: CustomerTrustLevel
): SupabaseConfidence {
  switch (trustLevel) {
    case 'Alta':
      return 'alta';
    case 'Moderada':
      return 'moderada';
    case 'Baja':
      return 'baja';
    case 'Sin historial':
    default:
      return 'sin_historial';
  }
}

export function fromSupabaseConfidence(
  raw?: string | null
): CustomerTrustLevel {
  switch (raw) {
    case 'alta':
    case 'Alta':
      return 'Alta';
    case 'moderada':
    case 'Moderada':
      return 'Moderada';
    case 'baja':
    case 'Baja':
      return 'Baja';
    case 'sin_historial':
    case 'Sin historial':
    default:
      return 'Sin historial';
  }
}

export function fromSupabaseGender(raw?: string | null): CustomerGender {
  const norm = normalizeSearchText(raw || '');
  if (norm === 'masculino' || norm === 'hombre') return 'Masculino';
  if (norm === 'otro') return 'Otro';
  return 'Femenino';
}

export function fromSupabaseActionType(
  raw?: string | null
): CustomerActivityEvent['kind'] {
  switch (raw) {
    case 'creacion':
      return 'created';
    case 'compra':
      return 'purchase';
    case 'deuda':
      return 'debt';
    case 'pago':
      return 'payment';
    case 'edicion':
    default:
      return 'updated';
  }
}

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const LONG_MONTHS_ES = [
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

export function formatSupabaseTimestamp(
  iso?: string | null,
  now = new Date()
): string {
  if (!iso) return 'Reciente';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Reciente';

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  const timeStr = `${hours}:${minutes} ${ampm}`;

  if (isSameDay) {
    return `Hoy · ${timeStr}`;
  }

  const day = date.getDate();
  const month = SHORT_MONTHS_ES[date.getMonth()] || '';
  const year = date.getFullYear();
  return `${day} ${month}, ${year} · ${timeStr}`;
}

export function formatSpanishDateGroup(
  iso?: string | null,
  now = new Date()
): string {
  if (!iso) return 'Reciente';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Reciente';

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) return 'Hoy';
  return `${date.getDate()} de ${LONG_MONTHS_ES[date.getMonth()] || ''}, ${date.getFullYear()}`;
}

function isPreorderInventoryStatus(status?: string | null): boolean {
  const norm = normalizeSearchText(status || '');
  return norm === 'pre_orden' || norm === 'preordenado' || norm === 'preorder';
}

export function mapCategoryRow(row: SupabaseCategoryRow): CategoryItem {
  const mappedIcon = fromSupabaseIconKey(row.icon_key);
  const resolvedIcon =
    mappedIcon === 'tag' ? resolveCategoryIconKind(row.name) : mappedIcon;

  return {
    id: row.id,
    name: row.name,
    iconKey: resolvedIcon,
    createdAt: row.created_at ?? undefined,
  };
}

export function mapInventoryRow(row: SupabaseInventoryRow): ProductItem {
  const categoryName = row.categories?.name || 'General';
  const catIcon = fromSupabaseIconKey(row.categories?.icon_key);
  const resolvedIcon =
    catIcon === 'tag'
      ? resolveCategoryIconKind(categoryName, row.name)
      : catIcon;

  const isPreorder = isPreorderInventoryStatus(row.status);
  const stock = isPreorder ? 0 : Math.max(0, Math.round(Number(row.stock) || 0));

  return {
    id: row.id,
    name: row.name,
    category: categoryName,
    categoryId: row.category_id ?? undefined,
    iconKey: resolvedIcon,
    price: Math.max(0, Number(row.price) || 0),
    sizes: row.size?.trim() || 'Única',
    stock,
    isPreorder,
    imageUrl: row.image_url?.trim() || undefined,
    createdAt: row.created_at ?? undefined,
  };
}

export function assembleNoteGroups(
  groupRows: SupabaseNoteGroupRow[],
  itemRows: SupabaseNoteItemRow[]
): NoteGroup[] {
  const itemsByGroup = new Map<string, ChecklistNoteItem[]>();
  for (const row of itemRows) {
    const mapped: ChecklistNoteItem = {
      id: row.id,
      groupId: row.group_id,
      text: row.text,
      isCompleted: Boolean(row.is_completed),
      position: typeof row.position === 'number' ? row.position : 0,
      createdAt: row.created_at || '',
    };
    const list = itemsByGroup.get(row.group_id) ?? [];
    list.push(mapped);
    itemsByGroup.set(row.group_id, list);
  }

  const mappedGroups: NoteGroup[] = groupRows.map((grp) => ({
    id: grp.id,
    title: grp.title,
    position: typeof grp.position === 'number' ? grp.position : 0,
    createdAt: grp.created_at || '',
    items: itemsByGroup.get(grp.id) ?? [],
  }));

  return sortNoteGroups(mappedGroups);
}

export function assembleWorkspaceSnapshot(
  raw: {
    categories: SupabaseCategoryRow[];
    inventoryRows: SupabaseInventoryRow[];
    clientRows: SupabaseClientRow[];
    activityRows: SupabaseActivityRow[];
    debtRows: SupabaseDebtRow[];
    noteGroupRows?: SupabaseNoteGroupRow[];
    noteItemRows?: SupabaseNoteItemRow[];
  },
  now = new Date()
): WorkspaceSnapshot {
  const categories = raw.categories.map(mapCategoryRow);
  const products = raw.inventoryRows.map(mapInventoryRow);

  const clientNameById = new Map<string, string>();
  for (const cli of raw.clientRows) {
    clientNameById.set(cli.id, cli.name);
  }

  const activityByClient = new Map<string, SupabaseActivityRow[]>();
  for (const act of raw.activityRows) {
    const list = activityByClient.get(act.client_id) ?? [];
    list.push(act);
    activityByClient.set(act.client_id, list);
  }

  const debts: DebtItem[] = [];
  const archivedDebts: DebtItem[] = [];
  const purchasesByClient = new Map<string, CustomerPurchaseItem[]>();
  const maxOverdueDaysByClient = new Map<string, number>();

  const debtCountByClient = new Map<string, number>();
  for (const row of raw.debtRows) {
    debtCountByClient.set(
      row.client_id,
      (debtCountByClient.get(row.client_id) ?? 0) + 1
    );
  }

  for (const row of raw.debtRows) {
    const rawStatus = normalizeSearchText(row.status || '');
    const isPaid = rawStatus === 'pagada' || rawStatus === 'pagado';
    const clientActs = [...(activityByClient.get(row.client_id) ?? [])].sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    const archiveMarkerAct = clientActs.find((act) =>
      String(act.description || '').includes(`[debt:${row.id}]`)
    );
    const hasArchiveMarker = Boolean(
      archiveMarkerAct &&
        String(archiveMarkerAct.description || '').startsWith('Deuda archivada')
    );

    const totalAmount = Math.max(0, Number(row.total_amount) || 0);
    const isArchived =
      rawStatus === 'archivada' ||
      rawStatus === 'archived' ||
      (isPaid && (hasArchiveMarker || totalAmount > 0));

    const dueDateIso = row.due_date ? row.due_date.slice(0, 10) : '';
    const derivedFromDate = dueDateIso
      ? computeDebtStatusFromDate(dueDateIso, now)
      : { status: 'pending' as const };

    const isOverdue =
      !isPaid &&
      (rawStatus === 'en_mora' ||
        rawStatus === 'overdue' ||
        derivedFromDate.status === 'overdue');

    const overdueDays = isOverdue
      ? Math.max(1, derivedFromDate.overdueDays ?? 1)
      : undefined;

    if (overdueDays && !isArchived) {
      maxOverdueDaysByClient.set(
        row.client_id,
        Math.max(maxOverdueDaysByClient.get(row.client_id) ?? 0, overdueDays)
      );
    }

    const debtTimeMs = row.created_at ? new Date(row.created_at).getTime() : 0;

    // Recover external (non-inventory) item descriptions even after partial payments or edits
    const matchingEditAct = clientActs.find((act) => {
      if (act.action_type !== 'edicion') return false;
      const desc = String(act.description || '');
      if (!/^Deuda editada:\s*/i.test(desc)) return false;
      const actMs = act.created_at ? new Date(act.created_at).getTime() : 0;
      return !debtTimeMs || !actMs || actMs >= debtTimeMs - 1000;
    });

    const matchingCustomAct =
      matchingEditAct ??
      clientActs.find((act) => {
        if (act.action_type !== 'deuda') return false;
        const actMs = act.created_at ? new Date(act.created_at).getTime() : 0;
        if (debtTimeMs && actMs) {
          return Math.abs(actMs - debtTimeMs) < 30_000;
        }
        const actAmount = Number(act.amount) || 0;
        return Math.abs(actAmount - totalAmount) <= 0.01;
      }) ??
      clientActs.find(
        (act) =>
          act.action_type === 'deuda' &&
          Math.abs((Number(act.amount) || 0) - totalAmount) <= 0.01
      );

    const rawFallbackLabel = matchingCustomAct?.description
      ? String(matchingCustomAct.description)
          .replace(/^Deuda editada:\s*/i, '')
          .replace(/\s*·\s*\$[\d.,]+\s*USD$/i, '')
          .replace(/^Compra fiada(?:\s+adicional)?:\s*/i, '')
          .trim()
      : 'Compra fiada';

    const fallbackItemLabel = rawFallbackLabel || 'Compra fiada';
    const rawDebtItems = Array.isArray(row.debt_items) ? row.debt_items : [];
    const linkedInventoryNames = new Set(
      rawDebtItems
        .map((di) => normalizeSearchText(di.inventory?.name || ''))
        .filter(Boolean)
    );
    const externalLabelParts = fallbackItemLabel
      .split(',')
      .map((part) =>
        part
          .trim()
          .replace(/\s*\(\$[\d.,]+\)$/, '')
          .replace(/\s*\(x\d+\)$/i, '')
          .trim()
      )
      .filter(
        (part) =>
          part.length > 0 && !linkedInventoryNames.has(normalizeSearchText(part))
      );

    let externalItemCursor = 0;
    const mappedDebtItems: DebtLineItem[] = rawDebtItems.map((di) => {
      const hasInventoryName = Boolean(di.inventory?.name?.trim());
      const resolvedExternalName =
        !hasInventoryName && externalLabelParts.length > 0
          ? externalLabelParts[externalItemCursor++] ??
            externalLabelParts[externalLabelParts.length - 1]
          : undefined;
      const prodName =
        di.inventory?.name?.trim() ||
        resolvedExternalName ||
        fallbackItemLabel ||
        'Artículo fiado';
      const qty = Math.max(1, Math.round(Number(di.quantity) || 1));
      const unitPrice = Number(di.price_at_moment);
      const catIcon = fromSupabaseIconKey(di.inventory?.categories?.icon_key);
      const iconKey =
        catIcon === 'tag'
          ? resolveCategoryIconKind(di.inventory?.categories?.name, prodName)
          : catIcon;
      return {
        productId: di.product_id ?? undefined,
        name: prodName,
        quantity: qty,
        priceUsd: Number.isFinite(unitPrice) ? unitPrice : undefined,
        iconKey,
        category: di.inventory?.categories?.name,
      };
    });

    const itemsTotal = Math.round(
      mappedDebtItems.reduce(
        (sum, item) => sum + (item.priceUsd ?? 0) * item.quantity,
        0
      ) * 100
    ) / 100;

    const paymentActs = clientActs.filter((act) => {
      if (act.action_type !== 'pago') return false;
      const actMs = act.created_at ? new Date(act.created_at).getTime() : 0;
      if (debtTimeMs && actMs && actMs < debtTimeMs - 5000) return false;
      const clientDebtCount = debtCountByClient.get(row.client_id) ?? 1;
      if (clientDebtCount <= 1) return true;
      const desc = normalizeSearchText(act.description || '');
      if (desc.includes(normalizeSearchText(`[debt:${row.id}]`))) return true;
      return mappedDebtItems.some((item) =>
        desc.includes(normalizeSearchText(item.name))
      );
    });

    const paidFromLogs =
      Math.round(
        paymentActs.reduce((sum, act) => sum + (Number(act.amount) || 0), 0) * 100
      ) / 100;
    const deltaFromItems = Math.max(
      0,
      Math.round((itemsTotal - totalAmount) * 100) / 100
    );
    const paidAmountUsd = paidFromLogs > 0 ? paidFromLogs : deltaFromItems;
    const initialAmountUsd =
      itemsTotal > 0 && itemsTotal >= totalAmount
        ? Math.max(
            itemsTotal,
            Math.round((totalAmount + paidAmountUsd) * 100) / 100
          )
        : Math.round((totalAmount + paidAmountUsd) * 100) / 100;

    const latestPaymentAct = paymentActs[0];
    const lastPaymentDateLabel = latestPaymentAct?.created_at
      ? formatSpanishDueDate(String(latestPaymentAct.created_at).slice(0, 10))
      : 'Sin abonos';

    if (isArchived || !isPaid) {
      const customerName =
        row.clients?.name || clientNameById.get(row.client_id) || 'Cliente';
      const debtEntry: DebtItem = {
        id: row.id,
        clientId: row.client_id,
        customerName,
        amountUsd: totalAmount,
        initialAmountUsd,
        paidAmountUsd,
        lastPaymentDateLabel,
        dueDateLabel: dueDateIso
          ? formatSpanishDueDate(dueDateIso)
          : 'Por definir',
        dueDateRaw: dueDateIso || null,
        status: isOverdue ? 'overdue' : 'pending',
        overdueDays,
        isArchived,
        items: mappedDebtItems.length > 0 ? mappedDebtItems : undefined,
        createdAt: row.created_at || now.toISOString(),
      };
      if (isArchived) {
        archivedDebts.push(debtEntry);
      } else {
        debts.push(debtEntry);
      }
    }

    // Build Customer -> Compras entries from debts + debt_items
    const dateGroup = formatSpanishDateGroup(row.created_at, now);
    const statusLabel = isPaid
      ? 'Pagado'
      : isOverdue
        ? `${overdueDays ?? 1} días en mora`
        : 'Deudor';
    const statusTone: CustomerPurchaseItem['statusTone'] = isPaid
      ? 'green'
      : isOverdue
        ? 'pink'
        : 'amber';

    const clientPurchases = purchasesByClient.get(row.client_id) ?? [];

    if (rawDebtItems.length > 0) {
      for (const di of rawDebtItems) {
        const itemName = di.inventory?.name || fallbackItemLabel || 'Compra fiada';
        const qty = Math.max(1, Math.round(Number(di.quantity) || 1));
        const unitPrice = Number(di.price_at_moment) || 0;
        const lineAmount =
          unitPrice > 0 ? Math.round(unitPrice * qty * 100) / 100 : totalAmount;
        const catIcon = fromSupabaseIconKey(di.inventory?.categories?.icon_key);
        const iconType =
          catIcon === 'tag'
            ? resolveCategoryIconKind(di.inventory?.categories?.name, itemName)
            : catIcon;

        clientPurchases.push({
          id: di.id,
          dateGroup,
          itemName: qty > 1 ? `${itemName} (x${qty})` : itemName,
          amountUsd: lineAmount,
          statusLabel,
          statusTone,
          iconType,
        });
      }
    } else {
      clientPurchases.push({
        id: `pur_${row.id}`,
        dateGroup,
        itemName: fallbackItemLabel || 'Compra fiada',
        amountUsd: totalAmount,
        statusLabel,
        statusTone,
        iconType: resolveCategoryIconKind(undefined, fallbackItemLabel),
      });
    }

    purchasesByClient.set(row.client_id, clientPurchases);
  }

  const customers: Customer[] = raw.clientRows.map((cli) => {
    const status = fromSupabaseClientStatus(cli.status);
    const confidence = fromSupabaseConfidence(cli.confidence);
    const gender = fromSupabaseGender(cli.gender);
    const overdueDays =
      status === 'En mora'
        ? Math.max(1, maxOverdueDaysByClient.get(cli.id) ?? 1)
        : undefined;

    const rawClientActs = activityByClient.get(cli.id) ?? [];

    const cashPurchases: CustomerPurchaseItem[] = rawClientActs
      .filter((act) => act.action_type === 'compra')
      .map((act) => {
        const cleanDesc = String(act.description || 'Compra de contado')
          .replace(/^Venta al contado:\s*/i, '')
          .replace(/^Compra:\s*/i, '')
          .trim();
        return {
          id: `cash_${act.id}`,
          dateGroup: formatSpanishDateGroup(act.created_at, now),
          itemName: cleanDesc || 'Compra al contado',
          amountUsd: Math.max(0, Number(act.amount) || 0),
          statusLabel: 'Pagado',
          statusTone: 'green',
          iconType: resolveCategoryIconKind(undefined, cleanDesc),
        };
      });

    const acts = rawClientActs.map((act) => ({
      id: act.id,
      kind: fromSupabaseActionType(act.action_type),
      description: act.description || 'Actividad registrada',
      amountUsd:
        act.amount !== null && act.amount !== undefined && Number(act.amount) > 0
          ? Number(act.amount)
          : undefined,
      timestampLabel: formatSupabaseTimestamp(act.created_at, now),
    }));

    return {
      id: cli.id,
      name: cli.name,
      whatsapp: cli.phone || '',
      badgeLabel: status,
      notes: cli.notes || '',
      gender,
      status,
      trustLevel: confidence,
      overdueDays,
      purchases: [...cashPurchases, ...(purchasesByClient.get(cli.id) ?? [])],
      activityLog: acts,
      createdAt: cli.created_at || now.toISOString(),
      updatedAt: cli.created_at || now.toISOString(),
    };
  });

  const noteGroups = assembleNoteGroups(
    raw.noteGroupRows ?? [],
    raw.noteItemRows ?? []
  );

  return {
    categories,
    products,
    customers,
    debts,
    archivedDebts,
    noteGroups,
  };
}
