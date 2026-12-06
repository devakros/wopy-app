import type { CustomerTrustLevel, DebtItem } from '../types/wopy';
import type { SupabaseConfidence } from './supabaseMappers';

export interface ReliabilityScoreResult {
  score: number;
  scoreLabel: string;
  trustLevel: CustomerTrustLevel;
  supabaseConfidence: SupabaseConfidence;
  daysLate: number;
  isOnTime: boolean;
}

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

function toUtcDayMs(year: number, monthIndex0: number, day: number): number {
  return Date.UTC(year, monthIndex0, day);
}

/**
 * Computes automated reliability score & confidence when a debt is settled:
 * - On time or early (daysLate <= 0): 10/10 -> Alta
 * - 1 to 5 days late: 7/10 to 8/10 -> Moderada
 * - More than 5 days late: 4/10 down to 0/10 -> Baja
 */
export function calculateReliabilityScore(
  dueDateIso?: string | null,
  paymentDate: Date = new Date()
): ReliabilityScoreResult {
  const trimmed = dueDateIso?.trim() ?? '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (!isoMatch) {
    return {
      score: 10,
      scoreLabel: '10/10',
      trustLevel: 'Alta',
      supabaseConfidence: 'alta',
      daysLate: 0,
      isOnTime: true,
    };
  }

  const dueUtcMs = toUtcDayMs(
    Number(isoMatch[1]),
    Number(isoMatch[2]) - 1,
    Number(isoMatch[3])
  );
  const payUtcMs = toUtcDayMs(
    paymentDate.getFullYear(),
    paymentDate.getMonth(),
    paymentDate.getDate()
  );

  const rawDiffDays = Math.round((payUtcMs - dueUtcMs) / 86_400_000);
  const daysLate = Math.max(0, rawDiffDays);

  if (daysLate === 0) {
    return {
      score: 10,
      scoreLabel: '10/10',
      trustLevel: 'Alta',
      supabaseConfidence: 'alta',
      daysLate: 0,
      isOnTime: true,
    };
  }

  if (daysLate <= 5) {
    const score = daysLate <= 2 ? 8 : 7;
    return {
      score,
      scoreLabel: `${score}/10`,
      trustLevel: 'Moderada',
      supabaseConfidence: 'moderada',
      daysLate,
      isOnTime: false,
    };
  }

  const score = Math.max(0, 4 - Math.floor((daysLate - 6) / 3));
  return {
    score,
    scoreLabel: `${score}/10`,
    trustLevel: 'Baja',
    supabaseConfidence: 'baja',
    daysLate,
    isOnTime: false,
  };
}

export function toIsoDateString(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computeRelativeIsoDate(
  daysFromNow: number,
  now: Date = new Date()
): string {
  const safeDays = Math.round(Number.isFinite(daysFromNow) ? daysFromNow : 0);
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + safeDays
  );
  return toIsoDateString(target);
}

/**
 * Formats ISO date (`YYYY-MM-DD`) or Date into `"14 diciembre, 2026"`.
 */
export function formatCardSpanishDate(
  value?: string | Date | null
): string {
  if (!value) return 'Por definir';

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return 'Por definir';
    const month = LONG_MONTHS_ES[value.getMonth()] || '';
    return `${value.getDate()} ${month}, ${value.getFullYear()}`;
  }

  const trimmed = value.trim();
  if (!trimmed) return 'Por definir';

  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const year = Number(isoDateOnly[1]);
    const monthIndex = Number(isoDateOnly[2]) - 1;
    const day = Number(isoDateOnly[3]);
    const monthName = LONG_MONTHS_ES[monthIndex];
    if (monthName && day >= 1 && day <= 31) {
      return `${day} ${monthName}, ${year}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const month = LONG_MONTHS_ES[parsed.getMonth()] || '';
    return `${parsed.getDate()} ${month}, ${parsed.getFullYear()}`;
  }

  return trimmed;
}

export function formatPendingDebtsTitle(count: number): string {
  if (count === 0) return '0 Deudas pendientes';
  if (count === 1) return '1 Deuda pendiente';
  return `${count} Deudas pendientes`;
}

export interface PendingDebtSummaryRow {
  debtId: string;
  clientId?: string;
  customerName: string;
  amountUsd: number;
  status: DebtItem['status'];
}

export function buildPendingDebtsSummaryRows(
  debts: DebtItem[]
): PendingDebtSummaryRow[] {
  return debts
    .filter((d) => Number.isFinite(d.amountUsd) && d.amountUsd > 0)
    .map((d) => ({
      debtId: d.id,
      clientId: d.clientId,
      customerName: d.customerName,
      amountUsd: Math.round(d.amountUsd * 100) / 100,
      status: d.status,
    }));
}
