import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPendingDebtsSummaryRows,
  calculateReliabilityScore,
  computeRelativeIsoDate,
  formatCardSpanishDate,
  formatPendingDebtsTitle,
} from './reputationLogic';
import type { DebtItem } from '../types/wopy';

test('calculateReliabilityScore returns 10/10 Alta when paid early, on due date, or without due date', () => {
  const payDate = new Date(2026, 11, 14); // 14 Dec 2026

  const onTime = calculateReliabilityScore('2026-12-14', payDate);
  assert.equal(onTime.score, 10);
  assert.equal(onTime.scoreLabel, '10/10');
  assert.equal(onTime.trustLevel, 'Alta');
  assert.equal(onTime.supabaseConfidence, 'alta');
  assert.equal(onTime.isOnTime, true);

  const early = calculateReliabilityScore('2026-12-20', payDate);
  assert.equal(early.score, 10);
  assert.equal(early.trustLevel, 'Alta');

  const noDue = calculateReliabilityScore(null, payDate);
  assert.equal(noDue.score, 10);
  assert.equal(noDue.trustLevel, 'Alta');
});

test('calculateReliabilityScore returns 7-8/10 Moderada for 1-5 days late', () => {
  const twoDaysLate = calculateReliabilityScore('2026-12-10', new Date(2026, 11, 12));
  assert.equal(twoDaysLate.daysLate, 2);
  assert.equal(twoDaysLate.score, 8);
  assert.equal(twoDaysLate.trustLevel, 'Moderada');
  assert.equal(twoDaysLate.supabaseConfidence, 'moderada');

  const fiveDaysLate = calculateReliabilityScore('2026-12-10', new Date(2026, 11, 15));
  assert.equal(fiveDaysLate.daysLate, 5);
  assert.equal(fiveDaysLate.score, 7);
  assert.equal(fiveDaysLate.trustLevel, 'Moderada');
  assert.equal(fiveDaysLate.supabaseConfidence, 'moderada');
});

test('calculateReliabilityScore decreases progressively from 4/10 to 0/10 Baja for >5 days late', () => {
  const sixDaysLate = calculateReliabilityScore('2026-12-01', new Date(2026, 11, 7));
  assert.equal(sixDaysLate.daysLate, 6);
  assert.equal(sixDaysLate.score, 4);
  assert.equal(sixDaysLate.trustLevel, 'Baja');
  assert.equal(sixDaysLate.supabaseConfidence, 'baja');

  const twentyDaysLate = calculateReliabilityScore('2026-12-01', new Date(2026, 11, 21));
  assert.equal(twentyDaysLate.score, 0);
  assert.equal(twentyDaysLate.trustLevel, 'Baja');
});

test('computeRelativeIsoDate and formatCardSpanishDate format dates cleanly', () => {
  const base = new Date(2026, 11, 4); // 2026-12-04
  const plusTen = computeRelativeIsoDate(10, base);
  assert.equal(plusTen, '2026-12-14');
  assert.equal(formatCardSpanishDate(plusTen), '14 diciembre, 2026');
  assert.equal(formatCardSpanishDate(null), 'Por definir');
});

test('buildPendingDebtsSummaryRows and formatPendingDebtsTitle filter positive debts cleanly', () => {
  const sample: DebtItem[] = [
    {
      id: 'd1',
      clientId: 'c1',
      customerName: 'Mariana',
      amountUsd: 150,
      dueDateLabel: '15 de septiembre',
      status: 'overdue',
      createdAt: '2026-09-15T10:00:00.000Z',
    },
    {
      id: 'd2',
      clientId: 'c2',
      customerName: 'Carlos',
      amountUsd: 65,
      dueDateLabel: '30 de noviembre',
      status: 'pending',
      createdAt: '2026-11-30T10:00:00.000Z',
    },
    {
      id: 'd3',
      clientId: 'c3',
      customerName: 'Zero',
      amountUsd: 0,
      dueDateLabel: 'Por definir',
      status: 'pending',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ];

  const rows = buildPendingDebtsSummaryRows(sample);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].status, 'overdue');
  assert.equal(rows[1].amountUsd, 65);
  assert.equal(formatPendingDebtsTitle(rows.length), '2 Deudas pendientes');
  assert.equal(formatPendingDebtsTitle(1), '1 Deuda pendiente');
});
