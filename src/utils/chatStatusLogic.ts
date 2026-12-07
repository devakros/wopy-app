export type ChatLoadingPhase = 'analyzing' | 'database' | 'reputation';

export interface ChatLoadingStatus {
  phase: ChatLoadingPhase;
  label: string;
}

export const INITIAL_CHAT_STATUS: ChatLoadingStatus = {
  phase: 'analyzing',
  label: 'Analizando solicitud...',
};

const WRITE_TOOL_NAMES = new Set([
  'create_customer',
  'register_debt',
  'register_debt_payment',
  'register_cash_sale',
  'add_note_items',
]);

const QUERY_TOOL_NAMES = new Set([
  'draft_collection_reminder',
  'rank_top_debtors',
  'check_inventory_stock',
  'preview_bulk_price_update',
  'get_daily_financial_report',
  'check_critical_stock',
  'list_pending_debts',
  'get_client_account_status',
  'find_customers',
  'list_note_groups',
]);

export function resolveStatusBeforeTools(
  toolNames: string[]
): ChatLoadingStatus {
  if (toolNames.some((name) => WRITE_TOOL_NAMES.has(name))) {
    return {
      phase: 'database',
      label: 'Registrando en Supabase...',
    };
  }

  if (toolNames.some((name) => QUERY_TOOL_NAMES.has(name))) {
    return {
      phase: 'database',
      label: 'Consultando Supabase...',
    };
  }

  return {
    phase: 'database',
    label: 'Actualizando base de datos...',
  };
}

export function resolveStatusAfterTools(params: {
  toolNames: string[];
  settledDebt?: boolean;
}): ChatLoadingStatus {
  if (params.settledDebt) {
    return {
      phase: 'reputation',
      label: 'Calculando reputación...',
    };
  }

  if (params.toolNames.some((name) => WRITE_TOOL_NAMES.has(name))) {
    return {
      phase: 'database',
      label: 'Registrando en Supabase...',
    };
  }

  return {
    phase: 'database',
    label: 'Actualizando base de datos...',
  };
}
