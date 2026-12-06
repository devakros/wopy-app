import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isTransientGeminiError,
  mapGeminiClientError,
} from './geminiErrorLogic';

test('mapGeminiClientError classifies missing VITE_GEMINI_API_KEY cleanly', () => {
  const mapped = mapGeminiClientError(new Error('MISSING_VITE_GEMINI_API_KEY'));
  assert.equal(mapped.code, 'MISSING_API_KEY');
  assert.equal(mapped.retryable, false);
  assert.match(mapped.message, /VITE_GEMINI_API_KEY/);
});

test('mapGeminiClientError classifies offline and browser fetch network errors cleanly', () => {
  const offline = mapGeminiClientError(new TypeError('Failed to fetch'), {
    isOnline: false,
  });
  assert.equal(offline.code, 'OFFLINE');
  assert.equal(offline.retryable, true);

  const netErr = mapGeminiClientError(new TypeError('Failed to fetch'), {
    isOnline: true,
  });
  assert.equal(netErr.code, 'NETWORK_ERROR');
  assert.equal(netErr.retryable, true);
  assert.match(netErr.message, /Error de red/);
});

test('mapGeminiClientError classifies 400/403 API key errors, 429 rate limits, 404 model errors, and 5xx upstream errors', () => {
  const authErr = mapGeminiClientError(
    Object.assign(new Error('API_KEY_INVALID'), { status: 400 })
  );
  assert.equal(authErr.code, 'API_KEY_ERROR');
  assert.equal(authErr.retryable, false);

  const quotaErr = mapGeminiClientError(
    Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 })
  );
  assert.equal(quotaErr.code, 'RATE_LIMIT');
  assert.equal(quotaErr.retryable, true);

  const modelErr = mapGeminiClientError(
    Object.assign(new Error('NOT_FOUND'), { status: 404 })
  );
  assert.equal(modelErr.code, 'MODEL_NOT_FOUND');
  assert.equal(modelErr.retryable, false);

  const serverErr = mapGeminiClientError(
    Object.assign(new Error('Internal error'), { status: 503 })
  );
  assert.equal(serverErr.code, 'UPSTREAM_ERROR');
  assert.equal(serverErr.retryable, true);
});

test('isTransientGeminiError identifies retryable network and 5xx errors vs non-retryable 4xx', () => {
  assert.equal(isTransientGeminiError(new TypeError('Failed to fetch')), true);
  assert.equal(
    isTransientGeminiError(Object.assign(new Error('Unavailable'), { status: 503 })),
    true
  );
  assert.equal(
    isTransientGeminiError(Object.assign(new Error('Forbidden'), { status: 403 })),
    false
  );
});
