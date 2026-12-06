export interface MappedGeminiError {
  message: string;
  code:
    | 'OFFLINE'
    | 'NETWORK_ERROR'
    | 'TIMEOUT'
    | 'MISSING_API_KEY'
    | 'API_KEY_ERROR'
    | 'RATE_LIMIT'
    | 'MODEL_NOT_FOUND'
    | 'UPSTREAM_ERROR';
  retryable: boolean;
}

function extractNumericStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const rec = err as Record<string, unknown>;
  if (typeof rec.status === 'number' && Number.isFinite(rec.status)) {
    return rec.status;
  }
  if (typeof rec.statusCode === 'number' && Number.isFinite(rec.statusCode)) {
    return rec.statusCode;
  }
  if (rec.error && typeof rec.error === 'object') {
    const nested = rec.error as Record<string, unknown>;
    if (typeof nested.code === 'number' && Number.isFinite(nested.code)) {
      return nested.code;
    }
  }
  return undefined;
}

export function isTransientGeminiError(err: unknown): boolean {
  const status = extractNumericStatus(err);
  if (status !== undefined) {
    return status >= 500 || status === 408 || status === 429;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset')
  );
}

export function mapGeminiClientError(
  err: unknown,
  options?: { isOnline?: boolean }
): MappedGeminiError {
  if (options?.isOnline === false) {
    return {
      code: 'OFFLINE',
      retryable: true,
      message:
        'Sin conexión a internet. Verifica tu red e intenta nuevamente.',
    };
  }

  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();

  if (rawMessage === 'MISSING_VITE_GEMINI_API_KEY') {
    return {
      code: 'MISSING_API_KEY',
      retryable: false,
      message:
        'Falta configurar la variable de entorno VITE_GEMINI_API_KEY para conectar con Gemini.',
    };
  }

  if (
    lower.includes('aborterror') ||
    lower.includes('timeout') ||
    lower.includes('timed out')
  ) {
    return {
      code: 'TIMEOUT',
      retryable: true,
      message:
        'La conexión con Gemini tardó demasiado en responder. Revisa tu red e intenta de nuevo.',
    };
  }

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('unexpected token')
  ) {
    return {
      code: 'NETWORK_ERROR',
      retryable: true,
      message:
        'Error de red al conectar con Gemini. Verifica tu conexión a internet e intenta nuevamente.',
    };
  }

  const status = extractNumericStatus(err);

  if (
    status === 403 ||
    status === 401 ||
    status === 400 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return {
      code: 'API_KEY_ERROR',
      retryable: false,
      message:
        'No se pudo validar VITE_GEMINI_API_KEY. Revisa que la clave configurada en tu entorno sea válida.',
    };
  }

  if (status === 404 || lower.includes('not_found')) {
    return {
      code: 'MODEL_NOT_FOUND',
      retryable: false,
      message:
        'El modelo de Gemini configurado no está disponible en este momento.',
    };
  }

  if (status === 429 || lower.includes('resource_exhausted')) {
    return {
      code: 'RATE_LIMIT',
      retryable: true,
      message:
        'Se alcanzó el límite temporal de consultas a Gemini. Intenta nuevamente en unos segundos.',
    };
  }

  if (status !== undefined && status >= 500) {
    return {
      code: 'UPSTREAM_ERROR',
      retryable: true,
      message:
        'El servicio de Gemini no respondió temporalmente. Intenta de nuevo en unos momentos.',
    };
  }

  return {
    code: 'UPSTREAM_ERROR',
    retryable: false,
    message:
      'Ocurrió un problema al conectar con Gemini. Verifica tu conexión e intenta de nuevo.',
  };
}
