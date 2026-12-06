import React from 'react';
import { ArrowUpRight, BookOpen, Users } from 'lucide-react';
import type {
  ChatDebtCardPayload,
  ChatHistoryCardPayload,
  ChatPendingDebtEntry,
} from '../types/wopy';
import { formatPendingDebtsTitle } from '../utils/reputationLogic';
import { getCustomerStatusBadgeClasses } from './CustomerBadges';

function formatUsdCompact(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? `$${rounded}` : `$${rounded.toFixed(2)}`;
}

interface ChatDebtActionCardProps {
  title: 'Nueva deuda' | 'Deuda actualizada' | 'Estado de cuenta';
  payload: ChatDebtCardPayload;
  onOpen: () => void;
  testId?: string;
}

export const ChatDebtActionCard: React.FC<ChatDebtActionCardProps> = ({
  title,
  payload,
  onOpen,
  testId = 'chat-debt-card',
}) => {
  const showPaidAmount = typeof payload.paidAmountUsd === 'number';

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${title} de ${payload.customerName}`}
      data-testid={testId}
      className="group mt-3 w-full max-w-[340px] rounded-2xl border-[1px] border-[#1C1C1C] bg-white px-4 py-3.5 text-left shadow-2xs transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:border-white/30 dark:hover:bg-white/6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <BookOpen
            className="h-3.5 w-3.5 text-[#3F3F46] dark:text-[#D4D4D8]"
            strokeWidth={1.9}
          />
          <span>{title}</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#F4F4F5]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="truncate text-[18px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {payload.customerName}
        </span>
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-[12px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
            payload.statusLabel
          )}`}
        >
          {payload.statusLabel}
        </span>
      </div>

      <dl className="mt-3 space-y-1.5 text-[13px]">
        {showPaidAmount && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#71717A] dark:text-[#A1A1AA]">Abonó:</dt>
            <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
              {formatUsdCompact(payload.paidAmountUsd ?? 0)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">Deuda actual:</dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            {formatUsdCompact(payload.currentDebtUsd)}
          </dd>
        </div>

        {payload.paymentDateLabel && (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[#71717A] dark:text-[#A1A1AA]">Fecha abono:</dt>
            <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
              {payload.paymentDateLabel}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">Fecha cobro:</dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            {payload.dueDateLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="shrink-0 text-[#71717A] dark:text-[#A1A1AA]">Producto fiado:</dt>
          <dd className="truncate text-right font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {payload.productLabel}
          </dd>
        </div>
      </dl>
    </button>
  );
};

interface ChatPendingDebtsCardProps {
  entries: ChatPendingDebtEntry[];
  onOpen: () => void;
}

export const ChatPendingDebtsCard: React.FC<ChatPendingDebtsCardProps> = ({
  entries,
  onOpen,
}) => {
  const title = formatPendingDebtsTitle(entries.length);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir Libreta: ${title}`}
      data-testid="chat-pending-debts-card"
      className="group mt-3 w-full max-w-[340px] rounded-2xl border-[1px] border-[#1C1C1C] bg-white px-4 py-3.5 text-left shadow-2xs transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:border-white/30 dark:hover:bg-white/6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <BookOpen
            className="h-3.5 w-3.5 text-[#3F3F46] dark:text-[#D4D4D8]"
            strokeWidth={1.9}
          />
          <span>{title}</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#F4F4F5]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      {entries.length === 0 ? (
        <p className="mt-2.5 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
          No tienes deudas pendientes en este momento.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {entries.map((item) => {
            const dotColor =
              item.status === 'overdue'
                ? 'bg-[#F5A3A8] dark:bg-[#FB7185]'
                : 'bg-[#F5E084] dark:bg-[#FACC15]';

            return (
              <li
                key={item.debtId}
                className="flex items-center justify-between gap-3 text-[13.5px]"
              >
                <span className="flex min-w-0 items-center gap-2 text-[#3F3F46] dark:text-[#E4E4E7]">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.customerName}</span>
                </span>
                <span className="shrink-0 font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                  {formatUsdCompact(item.amountUsd)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </button>
  );
};

interface ChatClientHistoryCardProps {
  payload: ChatHistoryCardPayload;
  onOpen: () => void;
}

export const ChatClientHistoryCard: React.FC<ChatClientHistoryCardProps> = ({
  payload,
  onOpen,
}) => {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir historial de ${payload.customerName}`}
      data-testid="chat-client-history-card"
      className="group mt-3 w-full max-w-[340px] rounded-2xl border-[1px] border-[#1C1C1C] bg-white px-4 py-3.5 text-left shadow-2xs transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:border-white/30 dark:hover:bg-white/6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <Users
            className="h-3.5 w-3.5 text-[#3F3F46] dark:text-[#D4D4D8]"
            strokeWidth={1.9}
          />
          <span>Historial de cliente</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#F4F4F5]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="truncate text-[18px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {payload.customerName}
        </span>
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-[12px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
            payload.statusLabel
          )}`}
        >
          {payload.statusLabel}
        </span>
      </div>

      <dl className="mt-3 space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">Puntaje</dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            {payload.scoreLabel}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">Confiabilidad</dt>
          <dd className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {payload.trustLevel}
          </dd>
        </div>
      </dl>
    </button>
  );
};
