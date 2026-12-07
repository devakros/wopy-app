import { Type, type FunctionDeclaration } from '@google/genai';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ChatAction,
  Customer,
  CustomerGender,
  DebtLineItem,
  InventoryStockFilter,
} from '../types/wopy.ts';
import { findCustomersByQuery } from '../utils/customerLogic.ts';
import {
  convertUsdToVes,
  normalizeSearchText,
  resolveOperationPricing,
} from '../utils/debtLogic.ts';
import {
  buildDailyFinancialReport,
  buildInventoryStockDetail,
  buildPersonalizedReminder,
  computeBulkPriceAdjustments,
  findCriticalStockProducts,
  rankTopDebtors,
  resolveEffectiveBcvRate,
} from '../utils/managerAgentLogic.ts';
import {
  buildPendingDebtsSummaryRows,
  computeRelativeIsoDate,
  formatCardSpanishDate,
  toIsoDateString,
} from '../utils/reputationLogic.ts';
import {
  findNoteGroupByTitle,
  getNoteGroupProgress,
} from '../utils/notesLogic.ts';
import {
  type ChatContextSnapshot,
  addItemsToNamedGroupInSupabase,
  createClientInSupabase,
  fetchChatContextSnapshot,
  fetchNoteGroupsFromSupabase,
  formatCustomerQuickSummary,
  getClientAccountStatusFromSupabase,
  registerCashSaleInSupabase,
  registerDebtInSupabase,
  registerDebtPaymentInSupabase,
  updateClientInSupabase,
  updateDebtDueDateInSupabase,
} from './wopySupabase.ts';

export const WOPY_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'create_customer',
    description:
      'Registra un cliente nuevo en Supabase (`clients` y `client_activity_log`) con status `nuevo_cliente`. Úsalo cuando pidan registrar o crear un cliente nuevo.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: 'Nombre del cliente o clienta.',
        },
        whatsapp: {
          type: Type.STRING,
          description: 'Teléfono/WhatsApp si se indicó.',
        },
        gender: {
          type: Type.STRING,
          description: 'Femenino, Masculino u Otro.',
        },
        notes: {
          type: Type.STRING,
          description: 'Notas opcionales.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_customer_whatsapp',
    description: 'Asigna o actualiza el WhatsApp de un cliente en Supabase.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description:
            'Nombre o ID del cliente (si se omite, usa el cliente activo reciente).',
        },
        whatsapp: {
          type: Type.STRING,
          description: 'Número de WhatsApp.',
        },
      },
      required: ['whatsapp'],
    },
  },
  {
    name: 'update_customer_details',
    description: 'Actualiza notas o género de un cliente en Supabase.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description: 'Nombre o ID del cliente.',
        },
        notes: { type: Type.STRING, description: 'Notas.' },
        gender: {
          type: Type.STRING,
          description: 'Femenino, Masculino u Otro.',
        },
      },
      required: ['customerIdOrName'],
    },
  },
  {
    name: 'find_customers',
    description: 'Busca clientes registrados.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Texto de búsqueda.' },
      },
    },
  },
  {
    name: 'check_inventory_stock',
    description: 'Consulta precios, tallas y stock del inventario.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Producto o categoría.' },
        stockFilter: {
          type: Type.STRING,
          description: 'all, available, low, out_of_stock, preorder.',
        },
      },
    },
  },
  {
    name: 'register_debt',
    description:
      'Registra un fiado en `debts` y `debt_items`, descuenta stock y actualiza el cliente a `deudor` o `en_mora`. Omite fecha si no la dieron. Soporta precios puntuales por cliente vía `unitPriceUsd` o `amountUsd` SIN alterar el precio del catálogo en `inventory`.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING, description: 'Nombre del cliente.' },
        amountUsd: {
          type: Type.NUMBER,
          description: 'Total USD acordado (opcional si está en inventario).',
        },
        dueDateInput: {
          type: Type.STRING,
          description: 'Fecha YYYY-MM-DD si la dieron.',
        },
        daysFromNow: {
          type: Type.NUMBER,
          description: 'Días desde hoy si dieron plazo relativo.',
        },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unitPriceUsd: {
                type: Type.NUMBER,
                description:
                  'Precio unitario acordado en USD para esta venta puntual (ej. descuento o recargo solo para este cliente; no modifica `inventory`).',
              },
            },
            required: ['productName'],
          },
        },
      },
      required: ['customerName'],
    },
  },
  {
    name: 'update_debt_due_date',
    description: 'Asigna o actualiza la fecha de cobro de una deuda activa.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description: 'Nombre o ID del cliente.',
        },
        dueDateInput: { type: Type.STRING, description: 'Fecha YYYY-MM-DD.' },
        daysFromNow: { type: Type.NUMBER, description: 'Días desde hoy.' },
      },
    },
  },
  {
    name: 'register_debt_payment',
    description:
      'Registra abono parcial o pago total (100%) de deuda. Si cubre 100%, cierra la deuda y calcula puntaje/confiabilidad.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description: 'Nombre o ID del cliente.',
        },
        amountUsd: { type: Type.NUMBER, description: 'Monto abonado en USD.' },
        productName: { type: Type.STRING, description: 'Producto opcional.' },
      },
      required: ['amountUsd'],
    },
  },
  {
    name: 'get_client_account_status',
    description: 'Consulta el estado de cuenta individual de un cliente.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description: 'Nombre o ID del cliente.',
        },
      },
      required: ['customerIdOrName'],
    },
  },
  {
    name: 'list_pending_debts',
    description: 'Lista todas las deudas pendientes con saldo mayor a $0.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'draft_collection_reminder',
    description:
      'Redacta un mensaje personalizado de recordatorio de cobro adaptado a la deuda real, mora y nivel de confianza del cliente en Supabase, con botones de WhatsApp, Copiar y Editar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerIdOrName: {
          type: Type.STRING,
          description: 'Nombre o ID del cliente.',
        },
        customAngle: {
          type: Type.STRING,
          description:
            'Indicación opcional de tono o detalle extra (ej. ofrecer pago móvil o plazo hoy).',
        },
      },
      required: ['customerIdOrName'],
    },
  },
  {
    name: 'rank_top_debtors',
    description:
      'Rankea a los mayores deudores de mayor a menor saldo pendiente en USD y Bs. Úsalo cuando pregunten quiénes deben más.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.NUMBER,
          description: 'Cantidad máxima de deudores a mostrar (por defecto 10).',
        },
        onlyOverdue: {
          type: Type.BOOLEAN,
          description: 'True para filtrar solo los que están en mora.',
        },
      },
    },
  },
  {
    name: 'preview_bulk_price_update',
    description:
      'Calcula una vista previa de aumento o descuento masivo de precios por porcentaje o monto fijo en USD para un producto o categoría SIN modificar Supabase todavía. Muestra botones Aplicar cambios / Cancelar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        queryOrCategory: {
          type: Type.STRING,
          description:
            'Categoría o producto objetivo (ej. "camisas", "calzado", "todos").',
        },
        percentChange: {
          type: Type.NUMBER,
          description: 'Porcentaje de cambio (ej. 10 para +10%, -15 para -15%).',
        },
        fixedDeltaUsd: {
          type: Type.NUMBER,
          description: 'Cambio fijo en USD opcional (ej. 5 o -2).',
        },
      },
      required: ['queryOrCategory'],
    },
  },
  {
    name: 'register_cash_sale',
    description:
      'Registra en una sola transacción encadenada una venta pagada completa (de contado): crea o actualiza al cliente con status al_dia, descuenta stock del inventario y guarda la compra en client_activity_log.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: {
          type: Type.STRING,
          description: 'Nombre del cliente.',
        },
        amountUsd: {
          type: Type.NUMBER,
          description: 'Total pagado en USD (opcional si los productos tienen precio).',
        },
        whatsapp: {
          type: Type.STRING,
          description: 'Teléfono WhatsApp si fue indicado.',
        },
        gender: {
          type: Type.STRING,
          description: 'Femenino, Masculino u Otro.',
        },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unitPriceUsd: {
                type: Type.NUMBER,
                description:
                  'Precio unitario acordado en USD para este cliente (si difiere del catálogo; no modifica `inventory`).',
              },
            },
            required: ['productName'],
          },
        },
      },
      required: ['customerName'],
    },
  },
  {
    name: 'get_daily_financial_report',
    description:
      'Genera el reporte financiero flash de caja diaria: ventas al contado hoy, abonos cobrados hoy, nuevo crédito fiado hoy y total de cuentas por cobrar en USD y Bs.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'check_critical_stock',
    description:
      'Detecta productos con stock por debajo de un umbral de unidades (ej. menos de 5 unidades) y genera una lista de compras accionable para proveedor.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        threshold: {
          type: Type.NUMBER,
          description: 'Umbral mínimo de unidades (por defecto 5).',
        },
        queryOrCategory: {
          type: Type.STRING,
          description: 'Filtro opcional de categoría o producto.',
        },
      },
    },
  },
  {
    name: 'add_note_items',
    description:
      'Anota uno o varios artículos/pendientes dentro de una lista o agrupación de Notas en Supabase (`note_groups` y `note_items`). Busca el grupo por nombre o lo crea si no existe.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        groupTitle: {
          type: Type.STRING,
          description:
            'Nombre de la lista o agrupación (ej. "Centro Comercial", "Supermercado", "Encargos").',
        },
        items: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            'Lista de artículos o pendientes individuales a insertar en note_items (ej. ["5 pantalones negros", "3 blusas"]).',
        },
      },
      required: ['groupTitle', 'items'],
    },
  },
  {
    name: 'list_note_groups',
    description:
      'Consulta las listas y pendientes actuales guardados en la sección Notas de Supabase (`note_groups` y `note_items`).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        groupTitle: {
          type: Type.STRING,
          description: 'Nombre opcional de la lista específica a consultar.',
        },
      },
    },
  },
];

export function resolveCustomerInSnapshot(
  customers: Customer[],
  hint?: string,
  activeCustomerId?: string | null
): Customer | undefined {
  const cleanHint = (hint || '').trim();
  if (cleanHint) {
    const normHint = normalizeSearchText(cleanHint);
    return (
      customers.find((c) => c.id === cleanHint) ||
      customers.find((c) => normalizeSearchText(c.name) === normHint) ||
      customers.find((c) => normalizeSearchText(c.name).includes(normHint)) ||
      customers.find((c) => normHint.includes(normalizeSearchText(c.name)))
    );
  }
  if (activeCustomerId) {
    return customers.find((c) => c.id === activeCustomerId);
  }
  return customers[0];
}

export function buildWopySystemInstruction(params: {
  userName: string;
  storeName?: string;
  context: ChatContextSnapshot;
  activeCustomerId?: string | null;
  bcvRate?: number;
  now?: Date;
}): string {
  const {
    userName,
    storeName,
    context,
    activeCustomerId,
    bcvRate,
    now = new Date(),
  } = params;

  const effectiveBcv = resolveEffectiveBcvRate(bcvRate);
  const todayIso = toIsoDateString(now);
  const todayFormatted = formatCardSpanishDate(now);
  const activeCustomer = activeCustomerId
    ? context.customers.find((c) => c.id === activeCustomerId)
    : undefined;

  const customerSummary =
    context.customers.length > 0
      ? formatCustomerQuickSummary(context.customers)
      : 'Ninguno aún.';

  const inventorySummary =
    context.products.length > 0
      ? context.products
          .slice(0, 25)
          .map(
            (p) =>
              `- ${p.name} (${p.category}) | $${p.price} | Talla:${p.sizes} | Stock:${p.isPreorder ? 'Pre' : p.stock}`
          )
          .join('\n')
      : 'Vacío.';

  const activeDebtsSummary =
    context.debts.length > 0
      ? context.debts
          .slice(0, 20)
          .map(
            (d) =>
              `- ${d.customerName}: $${d.amountUsd} (${d.status === 'overdue' ? 'Mora' : 'Pend.'}, cobro ${d.dueDateLabel})`
          )
          .join('\n')
      : 'Ninguna.';

  const noteGroupsSummary =
    context.noteGroups.length > 0
      ? context.noteGroups
          .slice(0, 15)
          .map((g) => {
            const prog = getNoteGroupProgress(g);
            return `- ${g.title} (${prog.label})`;
          })
          .join('\n')
      : 'Ninguna.';

  return `Eres Wopy, asistente gerencial integral de ${storeName || 'la tienda'} para ${userName} (conectado en tiempo real a Supabase). Hoy: ${todayIso} (${todayFormatted}). Tasa BCV: ${effectiveBcv.toFixed(2)} Bs/$.

Reglas:
- Español natural, gerencial, claro y directo (sin markdown pesado ni dibujar tablas/tarjetas en texto; la app renderiza tarjetas interactivas debajo).
- Saludo: "Hola ${userName}, ¿en qué te puedo ayudar hoy?"
- Cliente nuevo sin compra -> create_customer. Si faltó teléfono, pregunta "¿Tienes su número de WhatsApp?". Al recibir número -> update_customer_whatsapp.
- Venta pagada completa / de contado (ej. "Vendí X a Y, pagó completo") -> register_cash_sale (crea cliente al día si es nuevo, descuenta stock y registra compra en una transacción).
- Fiado / crédito -> register_debt (omite fecha si no la dieron). Si devuelve needsDueDate:true, pregunta SOLO "¿Cuándo debería pagarte [Nombre] esa deuda?". Al recibir fecha -> update_debt_due_date.
- Precios puntuales por cliente (fiado o contado): si indican un precio especial, rebaja o recargo para un cliente específico (ej. "un pantalón que vale 30 pero déjaselo en 25 fiado"), pasa el precio acordado en unitPriceUsd (25) y amountUsd (25). NUNCA cambies el precio base del catálogo en inventory.
- Abono -> register_debt_payment.
- Cobranzas personalizadas:
  * "Escríbele a [Cliente] un recordatorio..." -> draft_collection_reminder (la app muestra tarjeta con mensaje editable, Copiar y WhatsApp).
  * "¿Quiénes deben más?" / ranking -> rank_top_debtors.
  * "¿Cuánto me debe X?" -> get_client_account_status. "¿Quién me debe?" -> list_pending_debts.
- Inventario y precios:
  * "¿Cuántos [producto] quedan?" / stock / precio -> check_inventory_stock.
  * "Sube/baja X% a [categoría/producto]" -> preview_bulk_price_update (NUNCA digas que ya se aplicó; explica que mostraste la vista previa para confirmar con Aplicar cambios o Cancelar).
  * "¿Qué productos están por debajo de X unidades?" / stock crítico -> check_critical_stock (la app incluye botón de lista de compras para proveedor).
- Caja diaria y reporte financiero flash ("¿Cuánto vendimos hoy y cuánto hay pendiente?") -> get_daily_financial_report.
- Notas y listas ("Anota en la lista de [Nombre]: ...", "Agrega a [Lista]: ...") -> add_note_items (busca el grupo en note_groups o lo crea si no existe e inserta los artículos en note_items). Para revisar listas -> list_note_groups.

Contexto (${todayIso}):
- Cliente activo: ${activeCustomer ? `${activeCustomer.name} (${activeCustomer.id})` : 'Ninguno'}
- Clientes (${context.customers.length}):
${customerSummary}
- Deudas activas (${context.debts.length}):
${activeDebtsSummary}
- Inventario (${context.products.length}):
${inventorySummary}
- Listas de Notas (${context.noteGroups.length}):
${noteGroupsSummary}`;
}

export interface ExecuteWopyToolContext {
  supabase: SupabaseClient;
  snapshot: ChatContextSnapshot;
  activeCustomerId: string | null;
  bcvRate?: number;
  storeName?: string;
  now?: Date;
}

export interface ExecuteWopyToolResult {
  toolResult: Record<string, unknown>;
  snapshot: ChatContextSnapshot;
  activeCustomerId: string | null;
  mutated: boolean;
  actionsToAppend: ChatAction[];
}

export async function executeWopyToolCall(
  callName: string,
  args: Record<string, unknown>,
  ctx: ExecuteWopyToolContext
): Promise<ExecuteWopyToolResult> {
  let { snapshot, activeCustomerId } = ctx;
  const now = ctx.now ?? new Date();
  const effectiveBcvRate = resolveEffectiveBcvRate(ctx.bcvRate);
  const storeName = ctx.storeName?.trim() || 'Wopy';
  let mutated = false;
  const actionsToAppend: ChatAction[] = [];

  if (callName === 'create_customer') {
    const rawGender =
      typeof args.gender === 'string' ? args.gender.trim() : undefined;
    const normalizedGender =
      rawGender === 'Masculino' || rawGender === 'Otro'
        ? rawGender
        : 'Femenino';

    const resCreate = await createClientInSupabase(ctx.supabase, {
      name: String(args.name || ''),
      whatsapp: typeof args.whatsapp === 'string' ? args.whatsapp : undefined,
      gender: normalizedGender,
      notes: typeof args.notes === 'string' ? args.notes : undefined,
    });

    mutated = true;
    const nowIso = now.toISOString();
    const createdCustomer: Customer = {
      id: resCreate.clientRow.id,
      name: resCreate.clientRow.name,
      whatsapp: resCreate.clientRow.phone || '',
      badgeLabel: resCreate.alreadyExisted ? 'Al día' : 'Cliente nuevo',
      gender: normalizedGender,
      status: resCreate.alreadyExisted
        ? snapshot.customers.find((c) => c.id === resCreate.clientRow.id)
            ?.status ?? 'Nuevo cliente'
        : 'Nuevo cliente',
      trustLevel: resCreate.alreadyExisted
        ? snapshot.customers.find((c) => c.id === resCreate.clientRow.id)
            ?.trustLevel ?? 'Sin historial'
        : 'Sin historial',
      notes: resCreate.clientRow.notes || '',
      createdAt: resCreate.clientRow.created_at || nowIso,
      updatedAt: nowIso,
    };

    const existingIdx = snapshot.customers.findIndex(
      (c) => c.id === createdCustomer.id
    );
    snapshot = {
      ...snapshot,
      customers:
        existingIdx >= 0
          ? snapshot.customers.map((c, idx) =>
              idx === existingIdx ? { ...c, ...createdCustomer } : c
            )
          : [createdCustomer, ...snapshot.customers],
    };
    activeCustomerId = resCreate.clientRow.id;

    actionsToAppend.push({
      type: resCreate.alreadyExisted ? 'customer_updated' : 'customer_created',
      customer: createdCustomer,
    });

    return {
      toolResult: {
        ok: true,
        alreadyExisted: resCreate.alreadyExisted,
        hasWhatsapp: Boolean(createdCustomer.whatsapp),
        customer: createdCustomer,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'update_customer_whatsapp') {
    const targetHint =
      typeof args.customerIdOrName === 'string'
        ? args.customerIdOrName.trim()
        : '';
    const matched = resolveCustomerInSnapshot(
      snapshot.customers,
      targetHint,
      activeCustomerId
    );

    if (!matched) {
      return {
        toolResult: {
          ok: false,
          error: 'No se encontró un cliente para asignarle ese WhatsApp.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const updatedRow = await updateClientInSupabase(ctx.supabase, matched.id, {
      whatsapp: String(args.whatsapp || ''),
    });
    mutated = true;
    const syncedCustomer: Customer = {
      ...matched,
      whatsapp: updatedRow.phone || String(args.whatsapp || ''),
      updatedAt: now.toISOString(),
    };
    snapshot = {
      ...snapshot,
      customers: snapshot.customers.map((c) =>
        c.id === matched.id ? syncedCustomer : c
      ),
    };
    activeCustomerId = matched.id;

    return {
      toolResult: {
        ok: true,
        customer: syncedCustomer,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'update_customer_details') {
    const targetHint = String(args.customerIdOrName || '');
    const matched =
      findCustomersByQuery(snapshot.customers, targetHint)[0] ||
      resolveCustomerInSnapshot(snapshot.customers, targetHint, activeCustomerId);

    if (!matched) {
      return {
        toolResult: { ok: false, error: 'Cliente no encontrado.' },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const rawGender =
      typeof args.gender === 'string' ? args.gender.trim() : undefined;
    const normalizedGender =
      rawGender === 'Femenino' ||
      rawGender === 'Masculino' ||
      rawGender === 'Otro'
        ? rawGender
        : undefined;

    await updateClientInSupabase(ctx.supabase, matched.id, {
      notes: typeof args.notes === 'string' ? args.notes : undefined,
      gender: normalizedGender,
    });
    mutated = true;
    const syncedCustomer: Customer = {
      ...matched,
      notes: typeof args.notes === 'string' ? args.notes : matched.notes,
      gender: normalizedGender ?? matched.gender,
      updatedAt: now.toISOString(),
    };
    snapshot = {
      ...snapshot,
      customers: snapshot.customers.map((c) =>
        c.id === matched.id ? syncedCustomer : c
      ),
    };
    activeCustomerId = matched.id;

    return {
      toolResult: {
        ok: true,
        customer: syncedCustomer,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'find_customers') {
    const query = typeof args.query === 'string' ? args.query : '';
    const matches = findCustomersByQuery(snapshot.customers, query);
    return {
      toolResult: {
        ok: true,
        count: matches.length,
        customers: matches.slice(0, 20),
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'check_inventory_stock') {
    const query = typeof args.query === 'string' ? args.query : '';
    const allowedFilters = new Set<InventoryStockFilter>([
      'all',
      'available',
      'low',
      'out_of_stock',
      'preorder',
    ]);
    const rawFilter =
      typeof args.stockFilter === 'string' &&
      allowedFilters.has(args.stockFilter as InventoryStockFilter)
        ? (args.stockFilter as InventoryStockFilter)
        : 'all';

    const detail = buildInventoryStockDetail(
      snapshot.products,
      query,
      effectiveBcvRate,
      rawFilter
    );

    actionsToAppend.push({
      type: 'inventory_stock_detail',
      inventoryDetail: detail,
    });

    return {
      toolResult: {
        ok: true,
        count: detail.items.length,
        totalUnits: detail.totalUnits,
        bcvRate: detail.bcvRate,
        products: detail.items,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'register_debt') {
    const customerName = String(args.customerName || '').trim();
    const rawItems = Array.isArray(args.items) ? args.items : [];

    const pricingInputs: Array<{
      productId?: string;
      name: string;
      quantity: number;
      explicitUnitPriceUsd?: number;
      catalogPriceUsd?: number;
    }> = [];

    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const rec = rawItem as Record<string, unknown>;
      const prodName = String(rec.productName || '').trim();
      if (!prodName) continue;
      const qty = Math.max(1, Math.round(Number(rec.quantity) || 1));

      const normItem = normalizeSearchText(prodName);
      const matchedProd =
        snapshot.products.find((p) => normalizeSearchText(p.name) === normItem) ??
        snapshot.products.find((p) =>
          normalizeSearchText(p.name).includes(normItem)
        ) ??
        snapshot.products.find((p) =>
          normItem.includes(normalizeSearchText(p.name))
        );

      const explicitUnitPrice =
        typeof rec.unitPriceUsd === 'number' &&
        Number.isFinite(rec.unitPriceUsd) &&
        rec.unitPriceUsd > 0
          ? rec.unitPriceUsd
          : undefined;

      pricingInputs.push({
        productId: matchedProd?.id,
        name: matchedProd?.name ?? prodName,
        quantity: qty,
        explicitUnitPriceUsd: explicitUnitPrice,
        catalogPriceUsd: matchedProd?.price,
      });
    }

    const providedAmount =
      typeof args.amountUsd === 'number' &&
      Number.isFinite(args.amountUsd) &&
      args.amountUsd > 0
        ? args.amountUsd
        : undefined;

    const resolvedPricing = resolveOperationPricing({
      items: pricingInputs,
      providedTotalUsd: providedAmount,
    });

    const mappedItems: DebtLineItem[] = resolvedPricing.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      priceUsd: item.unitPriceUsd > 0 ? item.unitPriceUsd : undefined,
    }));

    const finalAmountUsd = resolvedPricing.totalUsd;

    if (finalAmountUsd <= 0) {
      return {
        toolResult: {
          ok: false,
          error:
            'No pude determinar el monto en USD. Pregunta el precio o monto del producto fiado.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    let resolvedDueDateIso: string | undefined;
    if (
      typeof args.dueDateInput === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(args.dueDateInput.trim())
    ) {
      resolvedDueDateIso = args.dueDateInput.trim();
    } else if (
      typeof args.daysFromNow === 'number' &&
      Number.isFinite(args.daysFromNow) &&
      args.daysFromNow >= 0
    ) {
      resolvedDueDateIso = computeRelativeIsoDate(args.daysFromNow, now);
    }

    const existingCustomer = resolveCustomerInSnapshot(
      snapshot.customers,
      customerName,
      activeCustomerId
    );
    const exactOrExisting =
      existingCustomer &&
      normalizeSearchText(existingCustomer.name) ===
        normalizeSearchText(customerName)
        ? existingCustomer
        : snapshot.customers.find(
            (c) =>
              normalizeSearchText(c.name) === normalizeSearchText(customerName)
          );

    const regResult = await registerDebtInSupabase(ctx.supabase, {
      clientId: exactOrExisting?.id,
      customerName,
      amountUsd: finalAmountUsd,
      dueDateInput: resolvedDueDateIso,
      items: mappedItems,
    });

    mutated = true;
    snapshot = await fetchChatContextSnapshot(ctx.supabase);
    const syncedCustomer = snapshot.customers.find(
      (c) => c.id === regResult.clientId
    );
    activeCustomerId = regResult.clientId;

    const needsDueDate = !regResult.dueDateIso;

    if (!needsDueDate) {
      actionsToAppend.push({
        type: 'debt_created',
        customer: syncedCustomer,
        debtCard: {
          debtId: regResult.debtId,
          clientId: regResult.clientId,
          customerName: syncedCustomer?.name || customerName,
          statusLabel: regResult.clientStatus,
          currentDebtUsd: finalAmountUsd,
          dueDateLabel: formatCardSpanishDate(regResult.dueDateIso),
          productLabel: regResult.productSummary,
        },
      });
    }

    return {
      toolResult: {
        ok: true,
        needsDueDate,
        debtId: regResult.debtId,
        clientId: regResult.clientId,
        customerName: syncedCustomer?.name || customerName,
        amountUsd: finalAmountUsd,
        dueDateIso: regResult.dueDateIso,
        deductedItems: regResult.deductedItems,
        catalogPriceUnchanged: true,
        customPricedItems: resolvedPricing.items
          .filter((it) => it.isCustomPrice)
          .map((it) => ({
            name: it.name,
            agreedUnitPriceUsd: it.unitPriceUsd,
            catalogPriceUsd: it.catalogPriceUsd,
          })),
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'update_debt_due_date') {
    const targetHint =
      typeof args.customerIdOrName === 'string'
        ? args.customerIdOrName.trim()
        : '';
    const matched = resolveCustomerInSnapshot(
      snapshot.customers,
      targetHint,
      activeCustomerId
    );

    if (!matched) {
      return {
        toolResult: {
          ok: false,
          error: 'No encontré al cliente para asignarle fecha de cobro.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    let resolvedIso = '';
    if (
      typeof args.dueDateInput === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(args.dueDateInput.trim())
    ) {
      resolvedIso = args.dueDateInput.trim();
    } else if (
      typeof args.daysFromNow === 'number' &&
      Number.isFinite(args.daysFromNow)
    ) {
      resolvedIso = computeRelativeIsoDate(args.daysFromNow, now);
    }

    if (!resolvedIso) {
      return {
        toolResult: {
          ok: false,
          error: 'Necesito una fecha exacta o número de días válido.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const updatedDue = await updateDebtDueDateInSupabase(ctx.supabase, {
      clientId: matched.id,
      dueDateIso: resolvedIso,
    });

    mutated = true;
    const syncedCustomer: Customer = {
      ...matched,
      status: updatedDue.statusLabel,
      badgeLabel: updatedDue.statusLabel,
      updatedAt: now.toISOString(),
    };
    snapshot = {
      ...snapshot,
      customers: snapshot.customers.map((c) =>
        c.id === matched.id ? syncedCustomer : c
      ),
      debts: snapshot.debts.map((d) =>
        d.id === updatedDue.debtId
          ? {
              ...d,
              dueDateRaw: updatedDue.dueDateIso,
              dueDateLabel: updatedDue.dueDateLabel,
              status: updatedDue.statusLabel === 'En mora' ? 'overdue' : 'pending',
            }
          : d
      ),
    };
    activeCustomerId = matched.id;

    if (updatedDue.wasMissingDueDate) {
      actionsToAppend.push({
        type: 'debt_created',
        customer: syncedCustomer,
        debtCard: {
          debtId: updatedDue.debtId,
          clientId: updatedDue.clientId,
          customerName: updatedDue.customerName,
          statusLabel: updatedDue.statusLabel,
          currentDebtUsd: updatedDue.amountUsd,
          dueDateLabel: updatedDue.dueDateLabel,
          productLabel: updatedDue.productLabel,
        },
      });
    } else {
      const account = await getClientAccountStatusFromSupabase(
        ctx.supabase,
        matched.id
      );
      actionsToAppend.push({
        type: 'debt_updated',
        customer: syncedCustomer,
        debtCard: {
          debtId: updatedDue.debtId,
          clientId: updatedDue.clientId,
          customerName: updatedDue.customerName,
          statusLabel: updatedDue.statusLabel,
          paidAmountUsd:
            account.paidAmountUsd > 0 ? account.paidAmountUsd : undefined,
          currentDebtUsd: updatedDue.amountUsd,
          paymentDateLabel:
            account.paidAmountUsd > 0 ? account.paymentDateLabel : undefined,
          dueDateLabel: updatedDue.dueDateLabel,
          productLabel: updatedDue.productLabel,
        },
      });
    }

    return {
      toolResult: {
        ok: true,
        ...updatedDue,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'register_debt_payment') {
    const targetHint =
      typeof args.customerIdOrName === 'string'
        ? args.customerIdOrName.trim()
        : '';
    const matched = resolveCustomerInSnapshot(
      snapshot.customers,
      targetHint,
      activeCustomerId
    );

    if (!matched) {
      return {
        toolResult: {
          ok: false,
          error: 'No encontré a ese cliente en tu lista.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const amountUsd = Number(args.amountUsd);
    const paymentRes = await registerDebtPaymentInSupabase(ctx.supabase, {
      clientId: matched.id,
      amountUsd,
      productNameHint:
        typeof args.productName === 'string' ? args.productName : undefined,
      paymentDate: now,
    });

    mutated = true;
    const syncedCustomer: Customer = {
      ...matched,
      status: paymentRes.statusLabel,
      badgeLabel: paymentRes.statusLabel,
      trustLevel: paymentRes.reliability?.trustLevel ?? matched.trustLevel,
      updatedAt: now.toISOString(),
    };
    snapshot = {
      ...snapshot,
      customers: snapshot.customers.map((c) =>
        c.id === matched.id ? syncedCustomer : c
      ),
      debts: paymentRes.isSettled
        ? snapshot.debts.filter((d) => d.id !== paymentRes.debtId)
        : snapshot.debts.map((d) =>
            d.id === paymentRes.debtId
              ? {
                  ...d,
                  amountUsd: paymentRes.remainingUsd,
                  status: paymentRes.statusLabel === 'En mora' ? 'overdue' : 'pending',
                }
              : d
          ),
    };
    activeCustomerId = matched.id;

    if (paymentRes.isSettled && paymentRes.reliability) {
      actionsToAppend.push({
        type: 'debt_updated',
        customer: syncedCustomer,
        debtCard: {
          debtId: paymentRes.debtId,
          clientId: paymentRes.clientId,
          customerName: paymentRes.customerName,
          statusLabel: paymentRes.statusLabel,
          paidAmountUsd: paymentRes.amountPaid,
          currentDebtUsd: 0,
          paymentDateLabel: paymentRes.paymentDateLabel,
          dueDateLabel: paymentRes.dueDateLabel,
          productLabel: paymentRes.productLabel,
        },
      });

      actionsToAppend.push({
        type: 'client_history',
        customer: syncedCustomer,
        caption: `He sumado un ${paymentRes.reliability.scoreLabel} al historial de ${paymentRes.customerName}.`,
        historyCard: {
          clientId: paymentRes.clientId,
          customerName: paymentRes.customerName,
          statusLabel: paymentRes.statusLabel,
          scoreLabel: paymentRes.reliability.scoreLabel,
          trustLevel: paymentRes.reliability.trustLevel,
        },
      });
    } else {
      actionsToAppend.push({
        type: 'debt_updated',
        customer: syncedCustomer,
        afterText: '¿Quieres que actualicemos la fecha de pago?',
        debtCard: {
          debtId: paymentRes.debtId,
          clientId: paymentRes.clientId,
          customerName: paymentRes.customerName,
          statusLabel: paymentRes.statusLabel,
          paidAmountUsd: paymentRes.amountPaid,
          currentDebtUsd: paymentRes.remainingUsd,
          paymentDateLabel: paymentRes.paymentDateLabel,
          dueDateLabel: paymentRes.dueDateLabel,
          productLabel: paymentRes.productLabel,
        },
      });
    }

    return {
      toolResult: {
        ok: true,
        ...paymentRes,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'get_client_account_status') {
    const targetHint =
      typeof args.customerIdOrName === 'string'
        ? args.customerIdOrName.trim()
        : '';
    const matched = resolveCustomerInSnapshot(
      snapshot.customers,
      targetHint,
      activeCustomerId
    );

    if (!matched) {
      return {
        toolResult: {
          ok: false,
          error: 'No encontré a ese cliente registrado.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const account = await getClientAccountStatusFromSupabase(
      ctx.supabase,
      matched.id
    );
    activeCustomerId = matched.id;

    actionsToAppend.push({
      type: 'account_status',
      customer: matched,
      debtCard: {
        debtId: account.debtId,
        clientId: account.clientId,
        customerName: account.customerName,
        statusLabel: account.statusLabel,
        paidAmountUsd: account.paidAmountUsd,
        currentDebtUsd: account.currentDebtUsd,
        paymentDateLabel: account.paymentDateLabel,
        dueDateLabel: account.dueDateLabel,
        productLabel: account.productLabel,
      },
    });

    return {
      toolResult: {
        ok: true,
        ...account,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'list_pending_debts') {
    const entries = buildPendingDebtsSummaryRows(snapshot.debts);
    actionsToAppend.push({
      type: 'pending_debts_summary',
      pendingDebts: entries,
    });

    return {
      toolResult: {
        ok: true,
        count: entries.length,
        pendingDebts: entries,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'draft_collection_reminder') {
    const targetHint =
      typeof args.customerIdOrName === 'string'
        ? args.customerIdOrName.trim()
        : '';
    const matched = resolveCustomerInSnapshot(
      snapshot.customers,
      targetHint,
      activeCustomerId
    );

    if (!matched) {
      return {
        toolResult: {
          ok: false,
          error: 'No encontré a ese cliente registrado en Supabase.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    activeCustomerId = matched.id;
    const reminder = buildPersonalizedReminder({
      customer: matched,
      debts: snapshot.debts,
      bcvRate: effectiveBcvRate,
      storeName,
      customAngle:
        typeof args.customAngle === 'string' ? args.customAngle : undefined,
    });

    actionsToAppend.push({
      type: 'collection_reminder',
      customer: matched,
      collectionReminder: reminder,
    });

    return {
      toolResult: {
        ok: true,
        reminder,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'rank_top_debtors') {
    const limit =
      typeof args.limit === 'number' && Number.isFinite(args.limit)
        ? args.limit
        : 10;
    const onlyOverdue = Boolean(args.onlyOverdue);
    const ranking = rankTopDebtors(snapshot.debts, effectiveBcvRate, {
      limit,
      onlyOverdue,
    });

    actionsToAppend.push({
      type: 'debtors_ranking',
      debtorsRanking: ranking,
    });

    return {
      toolResult: {
        ok: true,
        ...ranking,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'preview_bulk_price_update') {
    const queryOrCategory = String(args.queryOrCategory || '').trim();
    const percentChange =
      typeof args.percentChange === 'number' && Number.isFinite(args.percentChange)
        ? args.percentChange
        : 0;
    const fixedDeltaUsd =
      typeof args.fixedDeltaUsd === 'number' && Number.isFinite(args.fixedDeltaUsd)
        ? args.fixedDeltaUsd
        : 0;

    if (percentChange === 0 && fixedDeltaUsd === 0) {
      return {
        toolResult: {
          ok: false,
          error:
            'Indica un porcentaje o monto fijo para calcular el ajuste de precios.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const preview = computeBulkPriceAdjustments(snapshot.products, {
      queryOrCategory: queryOrCategory || 'todos',
      percentChange,
      fixedDeltaUsd,
      bcvRate: effectiveBcvRate,
    });

    if (preview.updates.length === 0) {
      return {
        toolResult: {
          ok: false,
          error: `No encontré productos que coincidan con "${queryOrCategory}".`,
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    actionsToAppend.push({
      type: 'bulk_price_preview',
      bulkPricePreview: preview,
    });

    return {
      toolResult: {
        ok: true,
        requiresConfirmation: true,
        affectedCount: preview.updates.length,
        preview,
      },
      snapshot,
      activeCustomerId,
      mutated: false,
      actionsToAppend,
    };
  }

  if (callName === 'register_cash_sale') {
    const customerName = String(args.customerName || '').trim();
    const rawItems = Array.isArray(args.items) ? args.items : [];
    const mappedItems = rawItems
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
      .map((rec) => ({
        name: String(rec.productName || '').trim(),
        quantity: Math.max(1, Math.round(Number(rec.quantity) || 1)),
        unitPriceUsd:
          typeof rec.unitPriceUsd === 'number' && Number.isFinite(rec.unitPriceUsd)
            ? rec.unitPriceUsd
            : undefined,
      }))
      .filter((it) => it.name.length > 0);

    const rawGender =
      typeof args.gender === 'string' ? args.gender.trim() : undefined;
    const normalizedGender: CustomerGender | undefined =
      rawGender === 'Masculino' || rawGender === 'Otro' || rawGender === 'Femenino'
        ? rawGender
        : undefined;

    const existingCustomer = resolveCustomerInSnapshot(
      snapshot.customers,
      customerName,
      activeCustomerId
    );
    const exactMatch =
      existingCustomer &&
      normalizeSearchText(existingCustomer.name) ===
        normalizeSearchText(customerName)
        ? existingCustomer
        : undefined;

    const saleRes = await registerCashSaleInSupabase(ctx.supabase, {
      clientId: exactMatch?.id,
      customerName,
      whatsapp: typeof args.whatsapp === 'string' ? args.whatsapp : undefined,
      gender: normalizedGender,
      amountUsd:
        typeof args.amountUsd === 'number' && Number.isFinite(args.amountUsd)
          ? args.amountUsd
          : undefined,
      items: mappedItems,
    });

    mutated = true;
    snapshot = await fetchChatContextSnapshot(ctx.supabase);
    const syncedCustomer = snapshot.customers.find(
      (c) => c.id === saleRes.clientId
    );
    activeCustomerId = saleRes.clientId;

    const salePayload = {
      clientId: saleRes.clientId,
      customerName: saleRes.customerName,
      isNewClient: saleRes.isNewClient,
      statusLabel: saleRes.statusLabel,
      trustLevel: saleRes.trustLevel,
      totalUsd: saleRes.totalUsd,
      totalVes: convertUsdToVes(saleRes.totalUsd, effectiveBcvRate),
      bcvRate: effectiveBcvRate,
      items: saleRes.items,
      paymentLabel: 'Pago completo de contado',
      dateLabel: formatCardSpanishDate(now),
    };

    actionsToAppend.push({
      type: 'sale_completed',
      customer: syncedCustomer,
      saleCompleted: salePayload,
    });

    return {
      toolResult: {
        ok: true,
        ...salePayload,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'get_daily_financial_report') {
    const report = buildDailyFinancialReport({
      activityRows: snapshot.activityRows,
      debts: snapshot.debts,
      bcvRate: effectiveBcvRate,
      now,
    });

    actionsToAppend.push({
      type: 'daily_financial_report',
      dailyFinancialReport: report,
    });

    return {
      toolResult: {
        ok: true,
        ...report,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'check_critical_stock') {
    const threshold =
      typeof args.threshold === 'number' && Number.isFinite(args.threshold)
        ? args.threshold
        : 5;
    const queryOrCategory =
      typeof args.queryOrCategory === 'string'
        ? args.queryOrCategory
        : undefined;

    const alert = findCriticalStockProducts(snapshot.products, threshold, {
      queryOrCategory,
      bcvRate: effectiveBcvRate,
      storeName,
    });

    actionsToAppend.push({
      type: 'critical_stock_alert',
      criticalStockAlert: alert,
    });

    return {
      toolResult: {
        ok: true,
        threshold: alert.threshold,
        count: alert.items.length,
        items: alert.items,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'add_note_items') {
    const groupTitle = String(args.groupTitle || '').trim();
    const rawItems = Array.isArray(args.items)
      ? args.items.map((item) => String(item || '').trim()).filter(Boolean)
      : [];

    if (!groupTitle || rawItems.length === 0) {
      return {
        toolResult: {
          ok: false,
          error: 'Debes indicar el nombre de la lista y al menos un artículo.',
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    const res = await addItemsToNamedGroupInSupabase(ctx.supabase, {
      groupTitle,
      items: rawItems,
    });

    mutated = true;
    snapshot = await fetchChatContextSnapshot(ctx.supabase);
    const prog = getNoteGroupProgress(res.group);

    actionsToAppend.push({
      type: 'note_items_added',
      noteItemsAdded: {
        groupId: res.group.id,
        groupTitle: res.group.title,
        createdGroup: res.createdGroup,
        addedItems: res.insertedItems.map((it) => ({
          id: it.id,
          text: it.text,
        })),
        completedCount: prog.completed,
        totalCount: prog.total,
      },
    });

    return {
      toolResult: {
        ok: true,
        groupId: res.group.id,
        groupTitle: res.group.title,
        createdGroup: res.createdGroup,
        addedCount: res.insertedItems.length,
        addedItems: res.insertedItems.map((it) => it.text),
        progress: prog.label,
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  if (callName === 'list_note_groups') {
    const groups = await fetchNoteGroupsFromSupabase(ctx.supabase);
    const queryTitle =
      typeof args.groupTitle === 'string' ? args.groupTitle.trim() : '';

    if (queryTitle) {
      const matched = findNoteGroupByTitle(groups, queryTitle);
      if (!matched) {
        return {
          toolResult: {
            ok: true,
            found: false,
            groups: [],
          },
          snapshot,
          activeCustomerId,
          mutated,
          actionsToAppend,
        };
      }
      const prog = getNoteGroupProgress(matched);
      return {
        toolResult: {
          ok: true,
          found: true,
          group: {
            id: matched.id,
            title: matched.title,
            progress: prog.label,
            items: matched.items.map((it) => ({
              text: it.text,
              isCompleted: it.isCompleted,
            })),
          },
        },
        snapshot,
        activeCustomerId,
        mutated,
        actionsToAppend,
      };
    }

    return {
      toolResult: {
        ok: true,
        count: groups.length,
        groups: groups.map((g) => ({
          id: g.id,
          title: g.title,
          progress: getNoteGroupProgress(g).label,
          pendingItems: g.items
            .filter((it) => !it.isCompleted)
            .map((it) => it.text),
        })),
      },
      snapshot,
      activeCustomerId,
      mutated,
      actionsToAppend,
    };
  }

  return {
    toolResult: { ok: false, error: `Herramienta desconocida: ${callName}` },
    snapshot,
    activeCustomerId,
    mutated,
    actionsToAppend,
  };
}
