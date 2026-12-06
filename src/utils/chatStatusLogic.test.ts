import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_CHAT_STATUS,
  resolveStatusAfterTools,
  resolveStatusBeforeTools,
} from './chatStatusLogic';

test('INITIAL_CHAT_STATUS starts in analyzing phase', () => {
  assert.equal(INITIAL_CHAT_STATUS.phase, 'analyzing');
  assert.equal(INITIAL_CHAT_STATUS.label, 'Analizando solicitud...');
});

test('resolveStatusBeforeTools maps write vs query vs update tool calls accurately', () => {
  assert.deepEqual(resolveStatusBeforeTools(['create_customer']), {
    phase: 'database',
    label: 'Registrando en Supabase...',
  });
  assert.deepEqual(resolveStatusBeforeTools(['register_debt']), {
    phase: 'database',
    label: 'Registrando en Supabase...',
  });
  assert.deepEqual(resolveStatusBeforeTools(['register_cash_sale']), {
    phase: 'database',
    label: 'Registrando en Supabase...',
  });
  assert.deepEqual(resolveStatusBeforeTools(['update_debt_due_date']), {
    phase: 'database',
    label: 'Actualizando base de datos...',
  });
  assert.deepEqual(resolveStatusBeforeTools(['list_pending_debts']), {
    phase: 'database',
    label: 'Consultando Supabase...',
  });
  assert.deepEqual(resolveStatusBeforeTools(['get_daily_financial_report']), {
    phase: 'database',
    label: 'Consultando Supabase...',
  });
});

test('resolveStatusAfterTools switches to Calculando reputación when debt is settled', () => {
  assert.deepEqual(
    resolveStatusAfterTools({
      toolNames: ['register_debt_payment'],
      settledDebt: true,
    }),
    {
      phase: 'reputation',
      label: 'Calculando reputación...',
    }
  );
  assert.deepEqual(
    resolveStatusAfterTools({
      toolNames: ['register_debt_payment'],
      settledDebt: false,
    }),
    {
      phase: 'database',
      label: 'Registrando en Supabase...',
    }
  );
});
