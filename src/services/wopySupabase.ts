import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CategoryItem,
  ChatSaleCompletedItem,
  ChecklistNoteItem,
  Customer,
  CustomerGender,
  CustomerStatus,
  CustomerTrustLevel,
  DebtItem,
  NoteGroup,
  ProductItem,
} from '../types/wopy';
import {
  type CreateCustomerInput,
  type UpdateCustomerInput,
  normalizePhoneNumber,
} from '../utils/customerLogic';
import {
  type CreateDebtInput,
  computeDebtStatusFromDate,
  normalizeSearchText,
  resolveOperationPricing,
} from '../utils/debtLogic';
import { type CreateProductInput } from '../utils/inventoryLogic';
import {
  findNoteGroupByTitle,
  normalizeGroupTitle,
  normalizeItemTextList,
} from '../utils/notesLogic';
import {
  type ReliabilityScoreResult,
  calculateReliabilityScore,
  formatCardSpanishDate,
  toIsoDateString,
} from '../utils/reputationLogic';
import {
  type SupabaseActivityRow,
  type SupabaseCategoryRow,
  type SupabaseClientRow,
  type SupabaseDebtRow,
  type SupabaseInventoryRow,
  type SupabaseNoteGroupRow,
  type SupabaseNoteItemRow,
  type WorkspaceSnapshot,
  assembleNoteGroups,
  assembleWorkspaceSnapshot,
  computeInventoryDbStatus,
  detectSupabaseCategoryIconKey,
  mapCategoryRow,
  toSupabaseClientStatus,
  toSupabaseConfidence,
} from '../utils/supabaseMappers';

export async function fetchWorkspaceSnapshot(
  client: SupabaseClient
): Promise<WorkspaceSnapshot> {
  const [catRes, invRes, cliRes, actRes, debtRes, noteGrpRes, noteItemRes] =
    await Promise.all([
      client
        .from('categories')
        .select('id, name, icon_key, created_at')
        .order('name', { ascending: true }),
      client
        .from('inventory')
        .select(
          'id, name, category_id, price, size, stock, status, image_url, created_at, categories(id, name, icon_key, created_at)'
        )
        .order('created_at', { ascending: false }),
      client
        .from('clients')
        .select('id, name, phone, status, confidence, gender, notes, created_at')
        .order('created_at', { ascending: false }),
      client
        .from('client_activity_log')
        .select('id, client_id, action_type, description, amount, created_at')
        .order('created_at', { ascending: false }),
      client
        .from('debts')
        .select(
          'id, client_id, total_amount, due_date, status, created_at, clients(id, name, phone, status), debt_items(id, debt_id, product_id, quantity, price_at_moment, inventory(id, name, price, category_id, categories(id, name, icon_key)))'
        )
        .order('created_at', { ascending: false }),
      client
        .from('note_groups')
        .select('id, title, position, created_at')
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      client
        .from('note_items')
        .select('id, group_id, text, is_completed, position, created_at')
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

  if (catRes.error) throw catRes.error;
  if (invRes.error) throw invRes.error;
  if (cliRes.error) throw cliRes.error;
  if (actRes.error) throw actRes.error;
  if (debtRes.error) throw debtRes.error;
  if (noteGrpRes.error) throw noteGrpRes.error;
  if (noteItemRes.error) throw noteItemRes.error;

  return assembleWorkspaceSnapshot({
    categories: (catRes.data ?? []) as unknown as SupabaseCategoryRow[],
    inventoryRows: (invRes.data ?? []) as unknown as SupabaseInventoryRow[],
    clientRows: (cliRes.data ?? []) as unknown as SupabaseClientRow[],
    activityRows: (actRes.data ?? []) as unknown as SupabaseActivityRow[],
    debtRows: (debtRes.data ?? []) as unknown as SupabaseDebtRow[],
    noteGroupRows: (noteGrpRes.data ?? []) as unknown as SupabaseNoteGroupRow[],
    noteItemRows: (noteItemRes.data ?? []) as unknown as SupabaseNoteItemRow[],
  });
}

export interface ChatContextSnapshot {
  customers: Customer[];
  products: ProductItem[];
  debts: DebtItem[];
  activityRows: SupabaseActivityRow[];
  noteGroups: NoteGroup[];
}

export async function fetchChatContextSnapshot(
  client: SupabaseClient
): Promise<ChatContextSnapshot> {
  const [invRes, cliRes, debtRes, actRes, noteGrpRes, noteItemRes] =
    await Promise.all([
      client
        .from('inventory')
        .select('id, name, price, size, stock, status, categories(name)')
        .order('created_at', { ascending: false }),
      client
        .from('clients')
        .select('id, name, phone, status, confidence, gender, notes, created_at')
        .order('created_at', { ascending: false }),
      client
        .from('debts')
        .select(
          'id, client_id, total_amount, due_date, status, created_at, clients(id, name), debt_items(id, quantity, price_at_moment, inventory(name))'
        )
        .neq('status', 'pagada')
        .neq('status', 'archivada')
        .gt('total_amount', 0)
        .order('created_at', { ascending: false }),
      client
        .from('client_activity_log')
        .select('id, client_id, action_type, description, amount, created_at')
        .order('created_at', { ascending: false })
        .limit(200),
      client
        .from('note_groups')
        .select('id, title, position, created_at')
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
      client
        .from('note_items')
        .select('id, group_id, text, is_completed, position, created_at')
        .order('position', { ascending: true })
        .order('created_at', { ascending: true }),
    ]);

  if (invRes.error) throw invRes.error;
  if (cliRes.error) throw cliRes.error;
  if (debtRes.error) throw debtRes.error;
  if (actRes.error) throw actRes.error;
  if (noteGrpRes.error) throw noteGrpRes.error;
  if (noteItemRes.error) throw noteItemRes.error;

  const activityRows = (actRes.data ?? []) as unknown as SupabaseActivityRow[];

  const snap = assembleWorkspaceSnapshot({
    categories: [],
    inventoryRows: (invRes.data ?? []) as unknown as SupabaseInventoryRow[],
    clientRows: (cliRes.data ?? []) as unknown as SupabaseClientRow[],
    activityRows,
    debtRows: (debtRes.data ?? []) as unknown as SupabaseDebtRow[],
    noteGroupRows: (noteGrpRes.data ?? []) as unknown as SupabaseNoteGroupRow[],
    noteItemRows: (noteItemRes.data ?? []) as unknown as SupabaseNoteItemRow[],
  });

  return {
    customers: snap.customers,
    products: snap.products,
    debts: snap.debts,
    activityRows,
    noteGroups: snap.noteGroups,
  };
}

export async function ensureCategoryInSupabase(
  client: SupabaseClient,
  categoryName: string
): Promise<CategoryItem> {
  const cleanName = categoryName.trim() || 'General';
  const normalizedTarget = normalizeSearchText(cleanName);

  const { data: existingRows, error: listErr } = await client
    .from('categories')
    .select('id, name, icon_key, created_at');
  if (listErr) throw listErr;

  const existing = (existingRows ?? []).find(
    (c) => normalizeSearchText(String(c.name || '')) === normalizedTarget
  ) as SupabaseCategoryRow | undefined;

  if (existing) {
    return mapCategoryRow(existing);
  }

  const iconKey = detectSupabaseCategoryIconKey(cleanName);
  const { data: inserted, error: insertErr } = await client
    .from('categories')
    .insert({ name: cleanName, icon_key: iconKey })
    .select('id, name, icon_key, created_at')
    .single();

  if (insertErr) throw insertErr;
  return mapCategoryRow(inserted as SupabaseCategoryRow);
}

export async function createClientInSupabase(
  client: SupabaseClient,
  input: CreateCustomerInput
): Promise<{ clientRow: SupabaseClientRow; alreadyExisted: boolean }> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('El nombre del cliente es obligatorio.');
  }

  const normalizedTarget = normalizeSearchText(cleanName);
  const { data: existingRows, error: listErr } = await client
    .from('clients')
    .select('id, name, phone, status, confidence, gender, notes, created_at');
  if (listErr) throw listErr;

  const existing = (existingRows ?? []).find(
    (c) => normalizeSearchText(String(c.name || '')) === normalizedTarget
  ) as SupabaseClientRow | undefined;

  if (existing) {
    const cleanPhone = input.whatsapp ? normalizePhoneNumber(input.whatsapp) : '';
    const nextNotes = input.notes?.trim();
    const updatePayload: Record<string, unknown> = {};
    if (cleanPhone && !existing.phone) updatePayload.phone = cleanPhone;
    if (nextNotes && !existing.notes) updatePayload.notes = nextNotes;

    if (Object.keys(updatePayload).length > 0) {
      const { data: updated, error: updErr } = await client
        .from('clients')
        .update(updatePayload)
        .eq('id', existing.id)
        .select('id, name, phone, status, confidence, gender, notes, created_at')
        .single();
      if (updErr) throw updErr;
      return {
        clientRow: updated as SupabaseClientRow,
        alreadyExisted: true,
      };
    }

    return { clientRow: existing, alreadyExisted: true };
  }

  const cleanPhone = input.whatsapp ? normalizePhoneNumber(input.whatsapp) : '';
  const { data: inserted, error: insertErr } = await client
    .from('clients')
    .insert({
      name: cleanName,
      phone: cleanPhone,
      status: input.status ? toSupabaseClientStatus(input.status) : 'nuevo_cliente',
      confidence: input.trustLevel
        ? toSupabaseConfidence(input.trustLevel)
        : 'sin_historial',
      gender: input.gender ?? 'Femenino',
      notes: input.notes?.trim() ?? '',
    })
    .select('id, name, phone, status, confidence, gender, notes, created_at')
    .single();

  if (insertErr) throw insertErr;
  const createdRow = inserted as SupabaseClientRow;

  const { error: logErr } = await client.from('client_activity_log').insert({
    client_id: createdRow.id,
    action_type: 'creacion',
    description: 'Cliente registrado en Wopy',
    amount: 0,
  });
  if (logErr) throw logErr;

  return { clientRow: createdRow, alreadyExisted: false };
}

export async function updateClientInSupabase(
  client: SupabaseClient,
  clientId: string,
  updates: UpdateCustomerInput
): Promise<SupabaseClientRow> {
  const payload: Record<string, unknown> = {};

  if (updates.name !== undefined) {
    const cleanName = updates.name.trim();
    if (!cleanName) {
      throw new Error('El nombre del cliente no puede estar vacío.');
    }
    payload.name = cleanName;
  }
  if (updates.whatsapp !== undefined) {
    payload.phone = updates.whatsapp.trim()
      ? normalizePhoneNumber(updates.whatsapp)
      : '';
  }
  if (updates.status !== undefined) {
    payload.status = toSupabaseClientStatus(updates.status);
  }
  if (updates.trustLevel !== undefined) {
    payload.confidence = toSupabaseConfidence(updates.trustLevel);
  }
  if (updates.gender !== undefined) {
    payload.gender = updates.gender;
  }
  if (updates.notes !== undefined) {
    payload.notes = updates.notes.trim();
  }

  const { data: updated, error: updErr } = await client
    .from('clients')
    .update(payload)
    .eq('id', clientId)
    .select('id, name, phone, status, confidence, gender, notes, created_at')
    .single();

  if (updErr) throw updErr;

  const { error: logErr } = await client.from('client_activity_log').insert({
    client_id: clientId,
    action_type: 'edicion',
    description: 'Datos del cliente actualizados',
    amount: 0,
  });
  if (logErr) throw logErr;

  return updated as SupabaseClientRow;
}

export async function deleteClientInSupabase(
  client: SupabaseClient,
  clientId: string
): Promise<void> {
  const { data: debtRows } = await client
    .from('debts')
    .select('id')
    .eq('client_id', clientId);

  const debtIds = (debtRows ?? []).map((d) => String(d.id));
  if (debtIds.length > 0) {
    await client.from('debt_items').delete().in('debt_id', debtIds);
    await client.from('debts').delete().in('id', debtIds);
  }

  await client.from('client_activity_log').delete().eq('client_id', clientId);

  const { error: delErr } = await client
    .from('clients')
    .delete()
    .eq('id', clientId);
  if (delErr) throw delErr;
}

export async function createProductInSupabase(
  client: SupabaseClient,
  input: CreateProductInput
): Promise<void> {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new Error('Ingresa el nombre del producto.');
  }

  const category = await ensureCategoryInSupabase(client, input.category);
  const isPreorder = Boolean(input.isPreorder);
  const stock = isPreorder
    ? 0
    : Math.max(0, Math.round(Number.isFinite(input.stock) ? input.stock : 0));
  const price = Math.max(0, Math.round((Number(input.price) || 0) * 100) / 100);
  const dbStatus = computeInventoryDbStatus(stock, isPreorder);

  const { error } = await client.from('inventory').insert({
    name: cleanName,
    category_id: category.id,
    price,
    size: input.sizes?.trim() || 'Única',
    stock,
    status: dbStatus,
    image_url: input.imageUrl?.trim() || null,
  });

  if (error) throw error;
}

export async function updateProductInSupabase(
  client: SupabaseClient,
  productId: string,
  updates: Partial<ProductItem>
): Promise<void> {
  const { data: current, error: fetchErr } = await client
    .from('inventory')
    .select('id, stock, status')
    .eq('id', productId)
    .single();

  if (fetchErr) throw fetchErr;

  const payload: Record<string, unknown> = {};

  if (updates.name !== undefined) {
    payload.name = updates.name.trim();
  }
  if (updates.category !== undefined) {
    const category = await ensureCategoryInSupabase(client, updates.category);
    payload.category_id = category.id;
  }
  if (updates.price !== undefined) {
    payload.price = Math.max(0, Math.round((Number(updates.price) || 0) * 100) / 100);
  }
  if (updates.sizes !== undefined) {
    payload.size = updates.sizes.trim() || 'Única';
  }
  if (updates.imageUrl !== undefined) {
    payload.image_url = updates.imageUrl?.trim() || null;
  }

  const nextPreorder =
    updates.isPreorder !== undefined
      ? Boolean(updates.isPreorder)
      : current.status === 'pre_orden';
  const nextStock =
    updates.stock !== undefined
      ? Math.max(0, Math.round(Number(updates.stock) || 0))
      : Math.max(0, Math.round(Number(current.stock) || 0));

  payload.stock = nextPreorder ? 0 : nextStock;
  payload.status = computeInventoryDbStatus(nextStock, nextPreorder);

  const { error: updErr } = await client
    .from('inventory')
    .update(payload)
    .eq('id', productId);

  if (updErr) throw updErr;
}

export async function restockProductInSupabase(
  client: SupabaseClient,
  productId: string,
  quantity: number
): Promise<void> {
  const safeStock = Math.max(1, Math.round(quantity || 1));
  const { error } = await client
    .from('inventory')
    .update({
      stock: safeStock,
      status: computeInventoryDbStatus(safeStock, false),
    })
    .eq('id', productId);

  if (error) throw error;
}

export async function deleteProductInSupabase(
  client: SupabaseClient,
  productId: string
): Promise<void> {
  await client
    .from('debt_items')
    .update({ product_id: null })
    .eq('product_id', productId);

  const { error } = await client.from('inventory').delete().eq('id', productId);
  if (error) throw error;
}

export interface RegisterDebtDbInput extends CreateDebtInput {
  clientId?: string;
}

export async function registerDebtInSupabase(
  client: SupabaseClient,
  input: RegisterDebtDbInput
): Promise<{
  clientId: string;
  debtId: string;
  dueDateIso: string | null;
  productSummary: string;
  clientStatus: CustomerStatus;
  deductedItems: Array<{ name: string; newStock: number }>;
}> {
  const cleanCustomerName = input.customerName.trim();
  const amountUsd = Math.round(input.amountUsd * 100) / 100;

  if (!cleanCustomerName || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    throw new Error('Completa el nombre del cliente y un monto válido en USD.');
  }

  // 1 & 4 in parallel: Resolve client + fetch inventory rows
  const [existingClientRes, invRes] = await Promise.all([
    input.clientId
      ? client
          .from('clients')
          .select('id, name, phone, status, confidence, gender, notes, created_at')
          .eq('id', input.clientId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    client.from('inventory').select('id, name, price, stock, status'),
  ]);

  if (invRes.error) throw invRes.error;

  let resolvedClient: SupabaseClientRow | undefined = existingClientRes.data
    ? (existingClientRes.data as SupabaseClientRow)
    : undefined;

  if (!resolvedClient) {
    const created = await createClientInSupabase(client, {
      name: cleanCustomerName,
    });
    resolvedClient = created.clientRow;
  }

  // 2. Compute debt status from optional due_date
  const rawDate = input.dueDateInput?.trim() || '';
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const derived = computeDebtStatusFromDate(isoDate || undefined);
  const isOverdue = input.status === 'overdue' || derived.status === 'overdue';
  const dbDebtStatus = isOverdue ? 'en_mora' : 'pendiente';

  // 3. Insert into `debts`
  const { data: insertedDebt, error: debtErr } = await client
    .from('debts')
    .insert({
      client_id: resolvedClient.id,
      total_amount: amountUsd,
      due_date: isoDate,
      status: dbDebtStatus,
    })
    .select('id')
    .single();

  if (debtErr) throw debtErr;
  const debtId = String(insertedDebt.id);

  const inventoryList = (invRes.data ?? []) as Array<{
    id: string;
    name: string;
    price: number | string | null;
    stock: number | null;
    status: string | null;
  }>;

  const cleanedItems = (input.items ?? [])
    .map((item) => ({
      productId: item.productId,
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity || 1)),
      priceUsd: item.priceUsd,
    }))
    .filter((item) => item.name.length > 0);

  const deductionsByProductId = new Map<string, number>();
  const debtItemsPayload: Array<{
    debt_id: string;
    product_id: string | null;
    quantity: number;
    price_at_moment: number;
  }> = [];

  const resolvedPricing = resolveOperationPricing({
    items: cleanedItems.map((item) => {
      const matched =
        (item.productId
          ? inventoryList.find((inv) => inv.id === item.productId)
          : undefined) ??
        inventoryList.find(
          (inv) => normalizeSearchText(inv.name) === normalizeSearchText(item.name)
        );

      const catalogPrice =
        matched?.price !== undefined && matched.price !== null
          ? Number(matched.price)
          : undefined;

      return {
        productId: matched?.id,
        name: item.name,
        quantity: item.quantity,
        explicitUnitPriceUsd: item.priceUsd,
        catalogPriceUsd:
          catalogPrice !== undefined && Number.isFinite(catalogPrice)
            ? catalogPrice
            : undefined,
      };
    }),
    providedTotalUsd: amountUsd,
  });

  for (const pricedItem of resolvedPricing.items) {
    const unitPrice =
      pricedItem.unitPriceUsd > 0
        ? pricedItem.unitPriceUsd
        : Math.round((amountUsd / Math.max(1, pricedItem.quantity)) * 100) / 100;

    debtItemsPayload.push({
      debt_id: debtId,
      product_id: pricedItem.productId ?? null,
      quantity: pricedItem.quantity,
      price_at_moment: unitPrice,
    });

    if (pricedItem.productId) {
      deductionsByProductId.set(
        pricedItem.productId,
        (deductionsByProductId.get(pricedItem.productId) ?? 0) + pricedItem.quantity
      );
    }
  }

  // 5-7 in parallel: insert debt_items, deduct inventory stock, update client status, insert activity log
  const nextClientStatus =
    isOverdue || resolvedClient.status === 'en_mora' ? 'en_mora' : 'deudor';
  const itemSummary =
    resolvedPricing.items.length > 0
      ? resolvedPricing.items
          .map((it) => {
            const base = it.quantity > 1 ? `${it.name} (x${it.quantity})` : it.name;
            return it.isCustomPrice && it.unitPriceUsd > 0
              ? `${base} ($${it.unitPriceUsd})`
              : base;
          })
          .join(', ')
      : 'Compra fiada';

  const deductedItems: Array<{ name: string; newStock: number }> = [];
  const postInsertOps: Promise<void>[] = [];

  if (debtItemsPayload.length > 0) {
    postInsertOps.push(
      (async () => {
        const { error: itemsErr } = await client
          .from('debt_items')
          .insert(debtItemsPayload);
        if (itemsErr) throw itemsErr;
      })()
    );
  }

  for (const [productId, qtyToDeduct] of deductionsByProductId.entries()) {
    const prod = inventoryList.find((inv) => inv.id === productId);
    if (!prod) continue;
    const currentStock = Math.max(0, Math.round(Number(prod.stock) || 0));
    const newStock = Math.max(0, currentStock - qtyToDeduct);
    const newStatus = computeInventoryDbStatus(newStock, false);
    deductedItems.push({ name: prod.name, newStock });
    postInsertOps.push(
      (async () => {
        const { error: stockErr } = await client
          .from('inventory')
          .update({ stock: newStock, status: newStatus })
          .eq('id', productId);
        if (stockErr) throw stockErr;
      })()
    );
  }

  postInsertOps.push(
    (async () => {
      const { error: cliUpdErr } = await client
        .from('clients')
        .update({ status: nextClientStatus })
        .eq('id', resolvedClient.id);
      if (cliUpdErr) throw cliUpdErr;
    })(),
    (async () => {
      const { error: actErr } = await client.from('client_activity_log').insert({
        client_id: resolvedClient.id,
        action_type: 'deuda',
        description: `Compra fiada: ${itemSummary}`,
        amount: amountUsd,
      });
      if (actErr) throw actErr;
    })()
  );

  await Promise.all(postInsertOps);

  return {
    clientId: resolvedClient.id,
    debtId,
    dueDateIso: isoDate,
    productSummary: itemSummary,
    clientStatus: nextClientStatus === 'en_mora' ? 'En mora' : 'Deudor',
    deductedItems,
  };
}

interface RawActiveDebtRow {
  id: string;
  client_id: string;
  total_amount: number | string | null;
  due_date: string | null;
  status: string | null;
  created_at: string | null;
  debt_items?: Array<{
    id: string;
    quantity: number | null;
    price_at_moment: number | string | null;
    inventory?: { name?: string | null } | null;
  }> | null;
}

async function resolveDebtProductLabel(
  client: SupabaseClient,
  debtRow: RawActiveDebtRow
): Promise<string> {
  const joinedNames = (debtRow.debt_items ?? [])
    .map((di) => di.inventory?.name?.trim())
    .filter((n): n is string => Boolean(n));
  if (joinedNames.length > 0) {
    return joinedNames.join(', ');
  }

  const { data: acts } = await client
    .from('client_activity_log')
    .select('action_type, description, amount, created_at')
    .eq('client_id', debtRow.client_id)
    .eq('action_type', 'deuda')
    .order('created_at', { ascending: false })
    .limit(5);

  const match = (acts ?? []).find((a) => a.description);
  if (match?.description) {
    return String(match.description).replace(/^Compra fiada:\s*/i, '').trim();
  }
  return 'Compra fiada';
}

export async function updateDebtDueDateInSupabase(
  client: SupabaseClient,
  input: {
    clientId: string;
    debtId?: string;
    dueDateIso: string;
  }
): Promise<{
  debtId: string;
  clientId: string;
  customerName: string;
  amountUsd: number;
  dueDateIso: string;
  dueDateLabel: string;
  productLabel: string;
  statusLabel: CustomerStatus;
  wasMissingDueDate: boolean;
}> {
  const cleanIso = input.dueDateIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanIso)) {
    throw new Error('La fecha de cobro debe tener formato YYYY-MM-DD.');
  }

  const [{ data: cliRow, error: cliErr }, { data: debtRows, error: debtErr }] =
    await Promise.all([
      client
        .from('clients')
        .select('id, name, status')
        .eq('id', input.clientId)
        .single(),
      client
        .from('debts')
        .select(
          'id, client_id, total_amount, due_date, status, created_at, debt_items(id, quantity, price_at_moment, inventory(name))'
        )
        .eq('client_id', input.clientId)
        .neq('status', 'pagada')
        .order('created_at', { ascending: false }),
    ]);

  if (cliErr) throw cliErr;
  if (debtErr) throw debtErr;

  const activeDebts = (debtRows ?? []) as unknown as RawActiveDebtRow[];
  const targetDebt =
    (input.debtId ? activeDebts.find((d) => d.id === input.debtId) : undefined) ??
    activeDebts.find((d) => !d.due_date) ??
    activeDebts[0];

  if (!targetDebt) {
    throw new Error(`No encontré una deuda activa para ${cliRow.name}.`);
  }

  const wasMissingDueDate = !targetDebt.due_date;
  const derived = computeDebtStatusFromDate(cleanIso);
  const nextDebtStatus = derived.status === 'overdue' ? 'en_mora' : 'pendiente';
  const nextClientDbStatus =
    derived.status === 'overdue' ? 'en_mora' : 'deudor';
  const dueDateLabel = formatCardSpanishDate(cleanIso);

  const [updDebtRes, updCliRes, productLabel] = await Promise.all([
    client
      .from('debts')
      .update({ due_date: cleanIso, status: nextDebtStatus })
      .eq('id', targetDebt.id),
    client
      .from('clients')
      .update({ status: nextClientDbStatus })
      .eq('id', input.clientId),
    resolveDebtProductLabel(client, targetDebt),
  ]);

  if (updDebtRes.error) throw updDebtRes.error;
  if (updCliRes.error) throw updCliRes.error;

  const { error: logErr } = await client.from('client_activity_log').insert({
    client_id: input.clientId,
    action_type: 'edicion',
    description: `Fecha de cobro asignada: ${dueDateLabel}`,
    amount: 0,
  });
  if (logErr) throw logErr;

  return {
    debtId: targetDebt.id,
    clientId: input.clientId,
    customerName: String(cliRow.name),
    amountUsd: Math.max(0, Number(targetDebt.total_amount) || 0),
    dueDateIso: cleanIso,
    dueDateLabel,
    productLabel,
    statusLabel: nextClientDbStatus === 'en_mora' ? 'En mora' : 'Deudor',
    wasMissingDueDate,
  };
}

export async function registerDebtPaymentInSupabase(
  client: SupabaseClient,
  input: {
    clientId: string;
    debtId?: string;
    amountUsd: number;
    productNameHint?: string;
    paymentDate?: Date;
  }
): Promise<{
  debtId: string;
  clientId: string;
  customerName: string;
  amountPaid: number;
  remainingUsd: number;
  isSettled: boolean;
  paymentDateIso: string;
  paymentDateLabel: string;
  dueDateIso: string | null;
  dueDateLabel: string;
  productLabel: string;
  statusLabel: CustomerStatus;
  reliability?: ReliabilityScoreResult;
}> {
  const requestedPayment = Math.round(input.amountUsd * 100) / 100;
  if (!Number.isFinite(requestedPayment) || requestedPayment <= 0) {
    throw new Error('El monto del abono debe ser mayor a $0.');
  }

  const payDate = input.paymentDate ?? new Date();
  const paymentDateIso = toIsoDateString(payDate);
  const paymentDateLabel = formatCardSpanishDate(payDate);

  const [{ data: cliRow, error: cliErr }, { data: debtRows, error: debtErr }] =
    await Promise.all([
      client
        .from('clients')
        .select('id, name, status, confidence')
        .eq('id', input.clientId)
        .single(),
      client
        .from('debts')
        .select(
          'id, client_id, total_amount, due_date, status, created_at, debt_items(id, quantity, price_at_moment, inventory(name))'
        )
        .eq('client_id', input.clientId)
        .neq('status', 'pagada')
        .order('created_at', { ascending: false }),
    ]);
  if (cliErr) throw cliErr;
  if (debtErr) throw debtErr;

  const activeDebts = ((debtRows ?? []) as unknown as RawActiveDebtRow[]).filter(
    (d) => (Number(d.total_amount) || 0) > 0
  );

  if (activeDebts.length === 0) {
    throw new Error(`${cliRow.name} no tiene deudas pendientes en este momento.`);
  }

  let targetDebt: RawActiveDebtRow | undefined = input.debtId
    ? activeDebts.find((d) => d.id === input.debtId)
    : undefined;

  if (!targetDebt && input.productNameHint?.trim()) {
    const hint = normalizeSearchText(input.productNameHint);
    targetDebt = activeDebts.find((d) =>
      (d.debt_items ?? []).some((di) =>
        normalizeSearchText(di.inventory?.name || '').includes(hint)
      )
    );
  }

  if (!targetDebt) {
    targetDebt = activeDebts[0];
  }

  const currentRemaining = Math.max(0, Number(targetDebt.total_amount) || 0);
  const appliedPayment =
    Math.round(Math.min(currentRemaining, requestedPayment) * 100) / 100;
  const nextRemaining =
    Math.round(Math.max(0, currentRemaining - appliedPayment) * 100) / 100;
  const isSettled = nextRemaining <= 0;

  const dueDateIso = targetDebt.due_date ? targetDebt.due_date.slice(0, 10) : null;
  const dueDateLabel = formatCardSpanishDate(dueDateIso);
  const productLabel = await resolveDebtProductLabel(client, targetDebt);

  let nextDebtStatus = targetDebt.status || 'pendiente';
  if (isSettled) {
    nextDebtStatus = 'pagada';
  } else if (dueDateIso) {
    nextDebtStatus =
      computeDebtStatusFromDate(dueDateIso, payDate).status === 'overdue'
        ? 'en_mora'
        : 'pendiente';
  }

  let reliability: ReliabilityScoreResult | undefined;
  let nextClientStatus: CustomerStatus = 'Deudor';

  if (isSettled) {
    reliability = calculateReliabilityScore(dueDateIso, payDate);

    const remainingUnpaid = activeDebts.filter((d) => d.id !== targetDebt.id);
    const hasRemainingOverdue = remainingUnpaid.some(
      (d) =>
        d.status === 'en_mora' ||
        (d.due_date
          ? computeDebtStatusFromDate(d.due_date.slice(0, 10), payDate).status ===
            'overdue'
          : false)
    );

    const nextClientDbStatus =
      remainingUnpaid.length === 0
        ? 'al_dia'
        : hasRemainingOverdue
          ? 'en_mora'
          : 'deudor';

    nextClientStatus =
      nextClientDbStatus === 'al_dia'
        ? 'Al día'
        : nextClientDbStatus === 'en_mora'
          ? 'En mora'
          : 'Deudor';

    const [{ error: updDebtErr }, { error: updCliErr }, { error: logErr }] =
      await Promise.all([
        client
          .from('debts')
          .update({
            total_amount: nextRemaining,
            status: nextDebtStatus,
          })
          .eq('id', targetDebt.id),
        client
          .from('clients')
          .update({
            status: nextClientDbStatus,
            confidence: reliability.supabaseConfidence,
          })
          .eq('id', input.clientId),
        client.from('client_activity_log').insert({
          client_id: input.clientId,
          action_type: 'pago',
          description: `Deuda saldada (${productLabel}) · Puntaje ${reliability.scoreLabel} (${reliability.trustLevel})`,
          amount: appliedPayment,
        }),
      ]);
    if (updDebtErr) throw updDebtErr;
    if (updCliErr) throw updCliErr;
    if (logErr) throw logErr;
  } else {
    nextClientStatus = nextDebtStatus === 'en_mora' ? 'En mora' : 'Deudor';
    const [{ error: updDebtErr }, { error: logErr }] = await Promise.all([
      client
        .from('debts')
        .update({
          total_amount: nextRemaining,
          status: nextDebtStatus,
        })
        .eq('id', targetDebt.id),
      client.from('client_activity_log').insert({
        client_id: input.clientId,
        action_type: 'pago',
        description: `Abono a deuda: ${productLabel}`,
        amount: appliedPayment,
      }),
    ]);
    if (updDebtErr) throw updDebtErr;
    if (logErr) throw logErr;
  }

  return {
    debtId: targetDebt.id,
    clientId: input.clientId,
    customerName: String(cliRow.name),
    amountPaid: appliedPayment,
    remainingUsd: nextRemaining,
    isSettled,
    paymentDateIso,
    paymentDateLabel,
    dueDateIso,
    dueDateLabel,
    productLabel,
    statusLabel: nextClientStatus,
    reliability,
  };
}

export async function getClientAccountStatusFromSupabase(
  client: SupabaseClient,
  clientId: string
): Promise<{
  debtId?: string;
  clientId: string;
  customerName: string;
  statusLabel: CustomerStatus;
  paidAmountUsd: number;
  currentDebtUsd: number;
  paymentDateLabel: string;
  dueDateLabel: string;
  productLabel: string;
}> {
  const [
    { data: cliRow, error: cliErr },
    { data: debtRows, error: debtErr },
    { data: paymentLogs },
  ] = await Promise.all([
    client.from('clients').select('id, name, status').eq('id', clientId).single(),
    client
      .from('debts')
      .select(
        'id, client_id, total_amount, due_date, status, created_at, debt_items(id, quantity, price_at_moment, inventory(name))'
      )
      .eq('client_id', clientId)
      .order('created_at', { ascending: false }),
    client
      .from('client_activity_log')
      .select('amount, created_at')
      .eq('client_id', clientId)
      .eq('action_type', 'pago')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);
  if (cliErr) throw cliErr;
  if (debtErr) throw debtErr;

  const allDebts = (debtRows ?? []) as unknown as RawActiveDebtRow[];
  const activeDebts = allDebts.filter(
    (d) => d.status !== 'pagada' && (Number(d.total_amount) || 0) > 0
  );
  const primaryDebt = activeDebts[0] ?? allDebts[0];

  const totalCurrentDebtUsd = Math.round(
    activeDebts.reduce((sum, d) => sum + (Number(d.total_amount) || 0), 0) * 100
  ) / 100;

  const relevantSinceMs = primaryDebt?.created_at
    ? new Date(primaryDebt.created_at).getTime() - 5000
    : 0;

  const matchingPayments = (paymentLogs ?? []).filter((log) => {
    if (!relevantSinceMs || !log.created_at) return true;
    return new Date(log.created_at).getTime() >= relevantSinceMs;
  });

  const paidAmountUsd = Math.round(
    matchingPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) * 100
  ) / 100;

  const latestPaymentDateLabel = matchingPayments[0]?.created_at
    ? formatCardSpanishDate(String(matchingPayments[0].created_at))
    : 'Sin abonos';

  const productLabel = primaryDebt
    ? await resolveDebtProductLabel(client, primaryDebt)
    : 'Sin compras fiadas';

  const dueDateLabel = primaryDebt?.due_date
    ? formatCardSpanishDate(primaryDebt.due_date.slice(0, 10))
    : 'Por definir';

  const hasOverdue = activeDebts.some(
    (d) =>
      d.status === 'en_mora' ||
      (d.due_date
        ? computeDebtStatusFromDate(d.due_date.slice(0, 10)).status === 'overdue'
        : false)
  );

  const statusLabel: CustomerStatus =
    totalCurrentDebtUsd <= 0
      ? 'Al día'
      : hasOverdue
        ? 'En mora'
        : 'Deudor';

  return {
    debtId: primaryDebt?.id,
    clientId,
    customerName: String(cliRow.name),
    statusLabel,
    paidAmountUsd,
    currentDebtUsd: totalCurrentDebtUsd,
    paymentDateLabel: latestPaymentDateLabel,
    dueDateLabel,
    productLabel,
  };
}

export async function recalculateClientStatusInSupabase(
  client: SupabaseClient,
  clientId: string
): Promise<CustomerStatus> {
  const { data: debtRows, error } = await client
    .from('debts')
    .select('id, status, total_amount, due_date')
    .eq('client_id', clientId);
  if (error) throw error;

  const activeDebts = (debtRows ?? []).filter((d) => {
    const raw = normalizeSearchText(String(d.status || ''));
    if (raw === 'pagada' || raw === 'pagado' || raw === 'archivada' || raw === 'archived') {
      return false;
    }
    return (Number(d.total_amount) || 0) > 0;
  });

  const hasOverdue = activeDebts.some((d) => {
    const raw = normalizeSearchText(String(d.status || ''));
    if (raw === 'en_mora' || raw === 'overdue') return true;
    return d.due_date
      ? computeDebtStatusFromDate(String(d.due_date).slice(0, 10)).status === 'overdue'
      : false;
  });

  const nextDbStatus =
    activeDebts.length === 0 ? 'al_dia' : hasOverdue ? 'en_mora' : 'deudor';

  const { error: updErr } = await client
    .from('clients')
    .update({ status: nextDbStatus })
    .eq('id', clientId);
  if (updErr) throw updErr;

  return nextDbStatus === 'al_dia'
    ? 'Al día'
    : nextDbStatus === 'en_mora'
      ? 'En mora'
      : 'Deudor';
}

export async function addMoreToDebtInSupabase(
  client: SupabaseClient,
  input: {
    debtId: string;
    clientId?: string;
    amountUsd: number;
    dueDateInput?: string;
    items?: Array<{
      productId?: string;
      name: string;
      quantity: number;
      priceUsd?: number;
    }>;
  }
): Promise<void> {
  const addedAmount = Math.round(input.amountUsd * 100) / 100;
  if (!Number.isFinite(addedAmount) || addedAmount <= 0) {
    throw new Error('Ingresa un monto válido en USD para sumar a la cuenta.');
  }

  const [{ data: debtRow, error: debtErr }, invRes] = await Promise.all([
    client
      .from('debts')
      .select('id, client_id, total_amount, due_date, status')
      .eq('id', input.debtId)
      .single(),
    client.from('inventory').select('id, name, price, stock, status'),
  ]);
  if (debtErr) throw debtErr;
  if (invRes.error) throw invRes.error;

  const resolvedClientId = input.clientId || String(debtRow.client_id);
  const currentTotal = Math.max(0, Number(debtRow.total_amount) || 0);
  const nextTotal = Math.round((currentTotal + addedAmount) * 100) / 100;

  const rawDate = input.dueDateInput?.trim() || '';
  const nextDueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : debtRow.due_date
      ? String(debtRow.due_date).slice(0, 10)
      : null;

  const derived = computeDebtStatusFromDate(nextDueDate || undefined);
  const nextDebtStatus =
    derived.status === 'overdue' || debtRow.status === 'en_mora'
      ? 'en_mora'
      : 'pendiente';

  const inventoryList = (invRes.data ?? []) as Array<{
    id: string;
    name: string;
    price: number | string | null;
    stock: number | null;
    status: string | null;
  }>;

  const cleanedItems = (input.items ?? [])
    .map((item) => ({
      productId: item.productId,
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity || 1)),
      priceUsd: item.priceUsd,
    }))
    .filter((item) => item.name.length > 0);

  const deductionsByProductId = new Map<string, number>();
  const debtItemsPayload: Array<{
    debt_id: string;
    product_id: string | null;
    quantity: number;
    price_at_moment: number;
  }> = [];

  const resolvedPricing = resolveOperationPricing({
    items: cleanedItems.map((item) => {
      const matched =
        (item.productId
          ? inventoryList.find((inv) => inv.id === item.productId)
          : undefined) ??
        inventoryList.find(
          (inv) => normalizeSearchText(inv.name) === normalizeSearchText(item.name)
        );
      const catalogPrice =
        matched?.price !== undefined && matched.price !== null
          ? Number(matched.price)
          : undefined;
      return {
        productId: matched?.id,
        name: item.name,
        quantity: item.quantity,
        explicitUnitPriceUsd: item.priceUsd,
        catalogPriceUsd:
          catalogPrice !== undefined && Number.isFinite(catalogPrice)
            ? catalogPrice
            : undefined,
      };
    }),
    providedTotalUsd: addedAmount,
  });

  for (const pricedItem of resolvedPricing.items) {
    const unitPrice =
      pricedItem.unitPriceUsd > 0
        ? pricedItem.unitPriceUsd
        : Math.round((addedAmount / Math.max(1, pricedItem.quantity)) * 100) / 100;

    debtItemsPayload.push({
      debt_id: input.debtId,
      product_id: pricedItem.productId ?? null,
      quantity: pricedItem.quantity,
      price_at_moment: unitPrice,
    });

    if (pricedItem.productId) {
      deductionsByProductId.set(
        pricedItem.productId,
        (deductionsByProductId.get(pricedItem.productId) ?? 0) + pricedItem.quantity
      );
    }
  }

  const itemSummary =
    resolvedPricing.items.length > 0
      ? resolvedPricing.items
          .map((it) => {
            const base = it.quantity > 1 ? `${it.name} (x${it.quantity})` : it.name;
            return it.isCustomPrice && it.unitPriceUsd > 0
              ? `${base} ($${it.unitPriceUsd})`
              : base;
          })
          .join(', ')
      : 'Saldo adicional';

  const ops: Promise<void>[] = [
    (async () => {
      const { error } = await client
        .from('debts')
        .update({
          total_amount: nextTotal,
          due_date: nextDueDate,
          status: nextDebtStatus,
        })
        .eq('id', input.debtId);
      if (error) throw error;
    })(),
    (async () => {
      const { error } = await client.from('client_activity_log').insert({
        client_id: resolvedClientId,
        action_type: 'deuda',
        description: `Compra fiada adicional: ${itemSummary}`,
        amount: addedAmount,
      });
      if (error) throw error;
    })(),
  ];

  if (debtItemsPayload.length > 0) {
    ops.push(
      (async () => {
        const { error } = await client.from('debt_items').insert(debtItemsPayload);
        if (error) throw error;
      })()
    );
  }

  for (const [productId, qtyToDeduct] of deductionsByProductId.entries()) {
    const prod = inventoryList.find((inv) => inv.id === productId);
    if (!prod) continue;
    const currentStock = Math.max(0, Math.round(Number(prod.stock) || 0));
    const newStock = Math.max(0, currentStock - qtyToDeduct);
    const newStatus = computeInventoryDbStatus(newStock, false);
    ops.push(
      (async () => {
        const { error } = await client
          .from('inventory')
          .update({ stock: newStock, status: newStatus })
          .eq('id', productId);
        if (error) throw error;
      })()
    );
  }

  await Promise.all(ops);
  await recalculateClientStatusInSupabase(client, resolvedClientId);
}

export async function updateDebtInSupabase(
  client: SupabaseClient,
  input: {
    debtId: string;
    clientId?: string;
    amountUsd: number;
    dueDateInput?: string;
    items?: Array<{
      productId?: string;
      name: string;
      quantity: number;
      priceUsd?: number;
    }>;
  }
): Promise<void> {
  const nextAmount = Math.round(input.amountUsd * 100) / 100;
  if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
    throw new Error('Ingresa un monto válido en USD.');
  }

  const [{ data: existingDebt, error: debtErr }, invRes] = await Promise.all([
    client
      .from('debts')
      .select('id, client_id, status')
      .eq('id', input.debtId)
      .single(),
    client.from('inventory').select('id, name, price'),
  ]);
  if (debtErr) throw debtErr;
  if (invRes.error) throw invRes.error;

  const resolvedClientId = input.clientId || String(existingDebt.client_id);
  const rawDate = input.dueDateInput?.trim() || '';
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const derived = computeDebtStatusFromDate(isoDate || undefined);
  const isArchived =
    normalizeSearchText(String(existingDebt.status || '')) === 'archivada';
  const nextDebtStatus = isArchived
    ? 'archivada'
    : derived.status === 'overdue'
      ? 'en_mora'
      : 'pendiente';

  const inventoryList = (invRes.data ?? []) as Array<{
    id: string;
    name: string;
    price: number | string | null;
  }>;

  const cleanedItems = (input.items ?? [])
    .map((item) => ({
      productId: item.productId,
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity || 1)),
      priceUsd: item.priceUsd,
    }))
    .filter((item) => item.name.length > 0);

  const resolvedPricing = resolveOperationPricing({
    items: cleanedItems.map((item) => {
      const matched =
        (item.productId
          ? inventoryList.find((inv) => inv.id === item.productId)
          : undefined) ??
        inventoryList.find(
          (inv) => normalizeSearchText(inv.name) === normalizeSearchText(item.name)
        );
      const catalogPrice =
        matched?.price !== undefined && matched.price !== null
          ? Number(matched.price)
          : undefined;
      return {
        productId: matched?.id,
        name: item.name,
        quantity: item.quantity,
        explicitUnitPriceUsd: item.priceUsd,
        catalogPriceUsd:
          catalogPrice !== undefined && Number.isFinite(catalogPrice)
            ? catalogPrice
            : undefined,
      };
    }),
    providedTotalUsd: nextAmount,
  });

  const debtItemsPayload: Array<{
    debt_id: string;
    product_id: string | null;
    quantity: number;
    price_at_moment: number;
  }> = resolvedPricing.items.map((pricedItem) => ({
    debt_id: input.debtId,
    product_id: pricedItem.productId ?? null,
    quantity: pricedItem.quantity,
    price_at_moment:
      pricedItem.unitPriceUsd > 0
        ? pricedItem.unitPriceUsd
        : Math.round((nextAmount / Math.max(1, pricedItem.quantity)) * 100) / 100,
  }));

  const { error: updErr } = await client
    .from('debts')
    .update({
      total_amount: nextAmount,
      due_date: isoDate,
      status: nextDebtStatus,
    })
    .eq('id', input.debtId);
  if (updErr) throw updErr;

  const { error: delItemsErr } = await client
    .from('debt_items')
    .delete()
    .eq('debt_id', input.debtId);
  if (delItemsErr) throw delItemsErr;

  if (debtItemsPayload.length > 0) {
    const { error: insItemsErr } = await client
      .from('debt_items')
      .insert(debtItemsPayload);
    if (insItemsErr) throw insItemsErr;
  }

  const hasExternalItems = resolvedPricing.items.some((it) => !it.productId);
  const editedSummary = resolvedPricing.items
    .map((it) => {
      const base = it.quantity > 1 ? `${it.name} (x${it.quantity})` : it.name;
      return it.isCustomPrice && it.unitPriceUsd > 0
        ? `${base} ($${it.unitPriceUsd})`
        : base;
    })
    .join(', ');

  await client.from('client_activity_log').insert({
    client_id: resolvedClientId,
    action_type: 'edicion',
    description:
      hasExternalItems && editedSummary
        ? `Deuda editada: ${editedSummary} · $${nextAmount} USD`
        : `Deuda editada ($${nextAmount} USD)`,
    amount: 0,
  });

  await recalculateClientStatusInSupabase(client, resolvedClientId);
}

export async function archiveDebtInSupabase(
  client: SupabaseClient,
  debtId: string
): Promise<void> {
  const { data: debtRow, error: fetchErr } = await client
    .from('debts')
    .select('id, client_id, total_amount')
    .eq('id', debtId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error: archiveErr } = await client
    .from('debts')
    .update({ status: 'archivada' })
    .eq('id', debtId);

  if (archiveErr) {
    // Fallback if database status column enforces a strict CHECK constraint
    const { error: fallbackErr } = await client
      .from('debts')
      .update({ status: 'pagada' })
      .eq('id', debtId);
    if (fallbackErr) throw fallbackErr;
  }

  await client.from('client_activity_log').insert({
    client_id: String(debtRow.client_id),
    action_type: 'edicion',
    description: `Deuda archivada [debt:${debtId}]`,
    amount: 0,
  });

  await recalculateClientStatusInSupabase(client, String(debtRow.client_id));
}

export async function restoreDebtInSupabase(
  client: SupabaseClient,
  debtId: string
): Promise<void> {
  const { data: debtRow, error: fetchErr } = await client
    .from('debts')
    .select('id, client_id, due_date')
    .eq('id', debtId)
    .single();
  if (fetchErr) throw fetchErr;

  const dueIso = debtRow.due_date ? String(debtRow.due_date).slice(0, 10) : '';
  const derived = computeDebtStatusFromDate(dueIso || undefined);
  const nextStatus = derived.status === 'overdue' ? 'en_mora' : 'pendiente';

  const { error: updErr } = await client
    .from('debts')
    .update({ status: nextStatus })
    .eq('id', debtId);
  if (updErr) throw updErr;

  await client.from('client_activity_log').insert({
    client_id: String(debtRow.client_id),
    action_type: 'edicion',
    description: `Deuda restaurada [debt:${debtId}]`,
    amount: 0,
  });

  await recalculateClientStatusInSupabase(client, String(debtRow.client_id));
}

export async function deleteDebtInSupabase(
  client: SupabaseClient,
  debtId: string
): Promise<void> {
  const { data: debtRow, error: fetchErr } = await client
    .from('debts')
    .select('id, client_id')
    .eq('id', debtId)
    .single();
  if (fetchErr) throw fetchErr;

  const { error: itemsErr } = await client
    .from('debt_items')
    .delete()
    .eq('debt_id', debtId);
  if (itemsErr) throw itemsErr;

  const { error: delErr } = await client.from('debts').delete().eq('id', debtId);
  if (delErr) throw delErr;

  await recalculateClientStatusInSupabase(client, String(debtRow.client_id));
}

export async function applyBulkInventoryPriceUpdateInSupabase(
  client: SupabaseClient,
  updates: Array<{ productId: string; newPriceUsd: number }>
): Promise<number> {
  const cleanUpdates = updates.filter(
    (u) =>
      Boolean(u.productId?.trim()) &&
      typeof u.newPriceUsd === 'number' &&
      Number.isFinite(u.newPriceUsd) &&
      u.newPriceUsd > 0
  );

  if (cleanUpdates.length === 0) {
    throw new Error('No hay precios válidos para actualizar.');
  }

  await Promise.all(
    cleanUpdates.map(async (u) => {
      const roundedPrice = Math.max(
        0.01,
        Math.round(u.newPriceUsd * 100) / 100
      );
      const { error } = await client
        .from('inventory')
        .update({ price: roundedPrice })
        .eq('id', u.productId);
      if (error) throw error;
    })
  );

  return cleanUpdates.length;
}

export async function registerCashSaleInSupabase(
  client: SupabaseClient,
  input: {
    clientId?: string;
    customerName: string;
    whatsapp?: string;
    gender?: CustomerGender;
    amountUsd?: number;
    items?: Array<{
      productId?: string;
      name: string;
      quantity: number;
      unitPriceUsd?: number;
    }>;
  }
): Promise<{
  clientId: string;
  customerName: string;
  isNewClient: boolean;
  statusLabel: CustomerStatus;
  trustLevel: CustomerTrustLevel;
  totalUsd: number;
  itemsSummary: string;
  items: ChatSaleCompletedItem[];
}> {
  const cleanName = input.customerName.trim();
  if (!cleanName) {
    throw new Error('El nombre del cliente es obligatorio.');
  }

  const normalizedTarget = normalizeSearchText(cleanName);

  const [clientsRes, invRes] = await Promise.all([
    client
      .from('clients')
      .select('id, name, phone, status, confidence, gender, notes, created_at'),
    client.from('inventory').select('id, name, price, stock, status'),
  ]);

  if (clientsRes.error) throw clientsRes.error;
  if (invRes.error) throw invRes.error;

  const clientRows = (clientsRes.data ?? []) as SupabaseClientRow[];
  const existingClient =
    (input.clientId
      ? clientRows.find((c) => c.id === input.clientId)
      : undefined) ??
    clientRows.find(
      (c) => normalizeSearchText(String(c.name || '')) === normalizedTarget
    );

  const inventoryList = (invRes.data ?? []) as Array<{
    id: string;
    name: string;
    price: number | string | null;
    stock: number | null;
    status: string | null;
  }>;

  const cleanedItems = (input.items ?? [])
    .map((item) => ({
      productId: item.productId,
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity || 1)),
      unitPriceUsd: item.unitPriceUsd,
    }))
    .filter((item) => item.name.length > 0);

  const deductionsByProductId = new Map<string, number>();
  const matchedEntries = cleanedItems.map((item) => {
    const matched =
      (item.productId
        ? inventoryList.find((inv) => inv.id === item.productId)
        : undefined) ??
      inventoryList.find(
        (inv) => normalizeSearchText(inv.name) === normalizeSearchText(item.name)
      ) ??
      inventoryList.find((inv) =>
        normalizeSearchText(inv.name).includes(normalizeSearchText(item.name))
      ) ??
      inventoryList.find((inv) =>
        normalizeSearchText(item.name).includes(normalizeSearchText(inv.name))
      );

    const catalogPrice =
      matched?.price !== undefined && matched.price !== null
        ? Math.max(0, Math.round((Number(matched.price) || 0) * 100) / 100)
        : undefined;

    return { item, matched, catalogPrice };
  });

  const providedAmount =
    typeof input.amountUsd === 'number' &&
    Number.isFinite(input.amountUsd) &&
    input.amountUsd > 0
      ? Math.round(input.amountUsd * 100) / 100
      : 0;

  const resolvedPricing = resolveOperationPricing({
    items: matchedEntries.map(({ item, matched, catalogPrice }) => ({
      productId: matched?.id,
      name: matched?.name ?? item.name,
      quantity: item.quantity,
      explicitUnitPriceUsd: item.unitPriceUsd,
      catalogPriceUsd: catalogPrice,
    })),
    providedTotalUsd: providedAmount > 0 ? providedAmount : undefined,
  });

  const finalTotalUsd = resolvedPricing.totalUsd;

  if (finalTotalUsd <= 0) {
    throw new Error(
      'No pude determinar el monto de la venta. Indica el precio o un producto con precio en inventario.'
    );
  }

  const resolvedItems: ChatSaleCompletedItem[] = resolvedPricing.items.map(
    (pricedItem, index) => {
      const matched = matchedEntries[index]?.matched;
      let remainingStock: number | undefined;
      if (matched) {
        const prevDeduction = deductionsByProductId.get(matched.id) ?? 0;
        const nextTotalDeduction = prevDeduction + pricedItem.quantity;
        deductionsByProductId.set(matched.id, nextTotalDeduction);
        const currentStock = Math.max(0, Math.round(Number(matched.stock) || 0));
        remainingStock = Math.max(0, currentStock - nextTotalDeduction);
      }

      return {
        productId: matched?.id,
        name: pricedItem.name,
        quantity: pricedItem.quantity,
        unitPriceUsd: pricedItem.unitPriceUsd,
        subtotalUsd: Math.round(pricedItem.unitPriceUsd * pricedItem.quantity * 100) / 100,
        remainingStock,
      };
    }
  );

  let clientId = '';
  let customerName = cleanName;
  let isNewClient = false;
  let statusLabel: CustomerStatus = 'Al día';
  let trustLevel: CustomerTrustLevel = 'Alta';

  const cleanPhone = input.whatsapp ? normalizePhoneNumber(input.whatsapp) : '';

  if (!existingClient) {
    const { data: insertedClient, error: insErr } = await client
      .from('clients')
      .insert({
        name: cleanName,
        phone: cleanPhone,
        status: 'al_dia',
        confidence: 'alta',
        gender: input.gender ?? 'Femenino',
        notes: '',
      })
      .select('id, name, phone, status, confidence')
      .single();

    if (insErr) throw insErr;
    clientId = String(insertedClient.id);
    customerName = String(insertedClient.name);
    isNewClient = true;

    const { error: createLogErr } = await client
      .from('client_activity_log')
      .insert({
        client_id: clientId,
        action_type: 'creacion',
        description: 'Cliente registrado por compra al contado',
        amount: 0,
      });
    if (createLogErr) throw createLogErr;
  } else {
    clientId = existingClient.id;
    customerName = existingClient.name;
    const updatePayload: Record<string, unknown> = {};
    if (cleanPhone && !existingClient.phone) updatePayload.phone = cleanPhone;

    // Only upgrade status/confidence if not currently owing/overdue
    const hasOpenDebtStatus =
      existingClient.status === 'deudor' || existingClient.status === 'en_mora';
    if (!hasOpenDebtStatus) {
      updatePayload.status = 'al_dia';
      if (
        !existingClient.confidence ||
        existingClient.confidence === 'sin_historial'
      ) {
        updatePayload.confidence = 'alta';
      }
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error: updCliErr } = await client
        .from('clients')
        .update(updatePayload)
        .eq('id', clientId);
      if (updCliErr) throw updCliErr;
    }

    statusLabel = hasOpenDebtStatus
      ? existingClient.status === 'en_mora'
        ? 'En mora'
        : 'Deudor'
      : 'Al día';
    trustLevel =
      existingClient.confidence === 'baja'
        ? 'Baja'
        : existingClient.confidence === 'moderada'
          ? 'Moderada'
          : 'Alta';
  }

  const itemsSummary =
    resolvedItems.length > 0
      ? resolvedItems
          .map((it) => (it.quantity > 1 ? `${it.name} (x${it.quantity})` : it.name))
          .join(', ')
      : 'Venta directa';

  const ops: Promise<void>[] = [
    (async () => {
      const { error } = await client.from('client_activity_log').insert({
        client_id: clientId,
        action_type: 'compra',
        description: `Venta al contado: ${itemsSummary}`,
        amount: finalTotalUsd,
      });
      if (error) throw error;
    })(),
  ];

  for (const [productId, qtyToDeduct] of deductionsByProductId.entries()) {
    const prod = inventoryList.find((inv) => inv.id === productId);
    if (!prod) continue;
    const currentStock = Math.max(0, Math.round(Number(prod.stock) || 0));
    const newStock = Math.max(0, currentStock - qtyToDeduct);
    const newStatus = computeInventoryDbStatus(newStock, false);
    ops.push(
      (async () => {
        const { error } = await client
          .from('inventory')
          .update({ stock: newStock, status: newStatus })
          .eq('id', productId);
        if (error) throw error;
      })()
    );
  }

  await Promise.all(ops);

  return {
    clientId,
    customerName,
    isNewClient,
    statusLabel,
    trustLevel,
    totalUsd: finalTotalUsd,
    itemsSummary,
    items: resolvedItems,
  };
}

export function formatCustomerQuickSummary(customers: Customer[]): string {
  return customers
    .slice(0, 30)
    .map(
      (c) =>
        `- ${c.name} (id: ${c.id}, whatsapp: ${c.whatsapp || 'pendiente'}, status: ${c.status || 'Nuevo cliente'}, confianza: ${c.trustLevel || 'Sin historial'}${c.notes ? `, notas: ${c.notes}` : ''})`
    )
    .join('\n');
}

export async function fetchNoteGroupsFromSupabase(
  client: SupabaseClient
): Promise<NoteGroup[]> {
  const [grpRes, itemRes] = await Promise.all([
    client
      .from('note_groups')
      .select('id, title, position, created_at')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('note_items')
      .select('id, group_id, text, is_completed, position, created_at')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);

  if (grpRes.error) throw grpRes.error;
  if (itemRes.error) throw itemRes.error;

  return assembleNoteGroups(
    (grpRes.data ?? []) as unknown as SupabaseNoteGroupRow[],
    (itemRes.data ?? []) as unknown as SupabaseNoteItemRow[]
  );
}

export async function createNoteGroupInSupabase(
  client: SupabaseClient,
  input: { title: string; position?: number }
): Promise<NoteGroup> {
  const cleanTitle = normalizeGroupTitle(input.title);
  if (!cleanTitle) {
    throw new Error('El nombre de la lista es obligatorio.');
  }

  let nextPosition = input.position;
  if (typeof nextPosition !== 'number') {
    const { data: existing, error: listErr } = await client
      .from('note_groups')
      .select('position');
    if (listErr) throw listErr;
    const maxPos = (existing ?? []).reduce((max, row) => {
      const pos = typeof row.position === 'number' ? row.position : 0;
      return Math.max(max, pos);
    }, -1);
    nextPosition = maxPos + 1;
  }

  const { data, error } = await client
    .from('note_groups')
    .insert({
      title: cleanTitle,
      position: nextPosition,
    })
    .select('id, title, position, created_at')
    .single();

  if (error) throw error;
  const row = data as SupabaseNoteGroupRow;
  return {
    id: row.id,
    title: row.title,
    position: typeof row.position === 'number' ? row.position : nextPosition,
    createdAt: row.created_at || new Date().toISOString(),
    items: [],
  };
}

export async function renameNoteGroupInSupabase(
  client: SupabaseClient,
  groupId: string,
  title: string
): Promise<void> {
  const cleanTitle = normalizeGroupTitle(title);
  if (!cleanTitle) {
    throw new Error('El nombre de la lista no puede estar vacío.');
  }
  const { error } = await client
    .from('note_groups')
    .update({ title: cleanTitle })
    .eq('id', groupId);
  if (error) throw error;
}

export async function deleteNoteGroupInSupabase(
  client: SupabaseClient,
  groupId: string
): Promise<void> {
  const { error: itemsErr } = await client
    .from('note_items')
    .delete()
    .eq('group_id', groupId);
  if (itemsErr) throw itemsErr;

  const { error: grpErr } = await client
    .from('note_groups')
    .delete()
    .eq('id', groupId);
  if (grpErr) throw grpErr;
}

export async function createNoteItemInSupabase(
  client: SupabaseClient,
  input: { groupId: string; text: string; position?: number }
): Promise<ChecklistNoteItem> {
  const cleanText = input.text.trim().replace(/\s+/g, ' ');
  if (!cleanText) {
    throw new Error('El texto del artículo es obligatorio.');
  }

  let nextPosition = input.position;
  if (typeof nextPosition !== 'number') {
    const { data: existing, error: listErr } = await client
      .from('note_items')
      .select('position')
      .eq('group_id', input.groupId);
    if (listErr) throw listErr;
    const maxPos = (existing ?? []).reduce((max, row) => {
      const pos = typeof row.position === 'number' ? row.position : 0;
      return Math.max(max, pos);
    }, -1);
    nextPosition = maxPos + 1;
  }

  const { data, error } = await client
    .from('note_items')
    .insert({
      group_id: input.groupId,
      text: cleanText,
      is_completed: false,
      position: nextPosition,
    })
    .select('id, group_id, text, is_completed, position, created_at')
    .single();

  if (error) throw error;
  const row = data as SupabaseNoteItemRow;
  return {
    id: row.id,
    groupId: row.group_id,
    text: row.text,
    isCompleted: Boolean(row.is_completed),
    position: typeof row.position === 'number' ? row.position : nextPosition,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export async function toggleNoteItemInSupabase(
  client: SupabaseClient,
  itemId: string,
  isCompleted: boolean
): Promise<void> {
  const { error } = await client
    .from('note_items')
    .update({ is_completed: isCompleted })
    .eq('id', itemId);
  if (error) throw error;
}

export async function deleteNoteItemInSupabase(
  client: SupabaseClient,
  itemId: string
): Promise<void> {
  const { error } = await client
    .from('note_items')
    .delete()
    .eq('id', itemId);
  if (error) throw error;
}

export async function clearCompletedNoteItemsInSupabase(
  client: SupabaseClient,
  groupId: string
): Promise<void> {
  const { error } = await client
    .from('note_items')
    .delete()
    .eq('group_id', groupId)
    .eq('is_completed', true);
  if (error) throw error;
}

export async function addItemsToNamedGroupInSupabase(
  client: SupabaseClient,
  input: { groupTitle: string; items: string[] }
): Promise<{
  group: NoteGroup;
  createdGroup: boolean;
  insertedItems: ChecklistNoteItem[];
}> {
  const cleanTitle = normalizeGroupTitle(input.groupTitle) || 'General';
  const cleanItems = normalizeItemTextList(input.items);
  if (cleanItems.length === 0) {
    throw new Error('Debes indicar al menos un artículo para anotar.');
  }

  const existingGroups = await fetchNoteGroupsFromSupabase(client);
  let targetGroup = findNoteGroupByTitle(existingGroups, cleanTitle);
  let createdGroup = false;

  if (!targetGroup) {
    targetGroup = await createNoteGroupInSupabase(client, {
      title: cleanTitle,
      position:
        existingGroups.reduce((m, g) => Math.max(m, g.position), -1) + 1,
    });
    createdGroup = true;
  }

  const startPosition =
    targetGroup.items.reduce((m, it) => Math.max(m, it.position), -1) + 1;

  const rowsToInsert = cleanItems.map((text, idx) => ({
    group_id: targetGroup!.id,
    text,
    is_completed: false,
    position: startPosition + idx,
  }));

  const { data: insertedRows, error: insErr } = await client
    .from('note_items')
    .insert(rowsToInsert)
    .select('id, group_id, text, is_completed, position, created_at');

  if (insErr) throw insErr;

  const insertedItems: ChecklistNoteItem[] = (
    (insertedRows ?? []) as SupabaseNoteItemRow[]
  ).map((row, idx) => ({
    id: row.id,
    groupId: row.group_id,
    text: row.text,
    isCompleted: Boolean(row.is_completed),
    position:
      typeof row.position === 'number' ? row.position : startPosition + idx,
    createdAt: row.created_at || new Date().toISOString(),
  }));

  const refreshedGroups = await fetchNoteGroupsFromSupabase(client);
  const updatedGroup =
    refreshedGroups.find((g) => g.id === targetGroup!.id) ?? {
      ...targetGroup,
      items: [...targetGroup.items, ...insertedItems],
    };

  return {
    group: updatedGroup,
    createdGroup,
    insertedItems,
  };
}
