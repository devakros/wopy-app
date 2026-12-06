export type ChatLoadingPhase = 'analyzing' | 'database' | 'reputation';

export interface ChatLoadingStatus {
  phase: ChatLoadingPhase;
  label: string;
}

export const INITIAL_CHAT_STATUS: ChatLoadingStatus = {
  phase: 'analyzing',
  label: 'Analizando solicitud...',
};

export function resolveStatusBeforeTools(
  toolNames: string[]
): ChatLoadingStatus {
  if (
    toolNames.some(
      (name) =>
        name === 'create_customer' ||
        name === 'register_debt' ||
        name === 'register_debt_payment'
    )
  ) {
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

  if (
    params.toolNames.some(
      (name) =>
        name === 'create_customer' ||
        name === 'register_debt' ||
        name === 'register_debt_payment'
    )
  ) {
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
