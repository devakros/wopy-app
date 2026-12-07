import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ListChecks,
  Loader2,
  MessageSquare,
  Package,
  Pencil,
  Send,
  Tag,
  Users,
  X,
} from 'lucide-react';
import type {
  ChatBulkPricePreviewPayload,
  ChatCollectionReminderPayload,
  ChatCriticalStockAlertPayload,
  ChatDailyFinancialReportPayload,
  ChatDebtCardPayload,
  ChatDebtorsRankingPayload,
  ChatHistoryCardPayload,
  ChatInventoryStockPayload,
  ChatNoteItemsAddedPayload,
  ChatPendingDebtEntry,
  ChatSaleCompletedPayload,
} from '../types/wopy';
import { formatDebtAmount, formatVesAmount } from '../utils/debtLogic';
import { buildWhatsappUrlWithText } from '../utils/managerAgentLogic';
import { formatPendingDebtsTitle } from '../utils/reputationLogic';
import { getCustomerStatusBadgeClasses } from './CustomerBadges';

function formatUsdCompact(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? `$${rounded}` : `$${rounded.toFixed(2)}`;
}

const CHAT_CARD_SURFACE_CLASS =
  'mt-3 w-full max-w-[350px] rounded-2xl border-[1px] border-[#1C1C1C] bg-white px-4 py-3.5 text-left shadow-2xs dark:border-white/15 dark:bg-[#19191F]';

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
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:hover:border-white/30 dark:hover:bg-white/6`}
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
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:hover:border-white/30 dark:hover:bg-white/6`}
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
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:hover:border-white/30 dark:hover:bg-white/6`}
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

interface ChatCollectionReminderCardProps {
  payload: ChatCollectionReminderPayload;
}

export const ChatCollectionReminderCard: React.FC<
  ChatCollectionReminderCardProps
> = ({ payload }) => {
  const [messageText, setMessageText] = useState(payload.message);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const liveWhatsappUrl = buildWhatsappUrlWithText(
    messageText,
    payload.phoneDigits
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div
      data-testid="chat-collection-reminder-card"
      className={CHAT_CARD_SURFACE_CLASS}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>Recordatorio de cobro</span>
        </span>
        <span className="rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[11px] font-medium text-[#3F3F46] dark:bg-white/10 dark:text-[#D4D4D8]">
          {payload.toneLabel}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {payload.customerName}
        </span>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
            payload.statusLabel
          )}`}
        >
          {payload.statusLabel}
        </span>
      </div>

      <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
        <span className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
          ${formatDebtAmount(payload.debtUsd)} USD
        </span>
        {payload.vesAmount > 0 && (
          <span className="text-[12px] tabular-nums">
            · Ref. Bs. {formatVesAmount(payload.vesAmount)}
          </span>
        )}
      </div>

      <div className="mt-3">
        {isEditing ? (
          <textarea
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            rows={4}
            aria-label="Editar mensaje de recordatorio"
            data-testid="reminder-edit-textarea"
            className="w-full rounded-xl border border-zinc-300 bg-[#FAFAFB] p-2.5 text-[13px] leading-relaxed text-[#18181B] focus:border-[#18181B] focus:outline-none dark:border-white/20 dark:bg-white/5 dark:text-[#F4F4F5]"
          />
        ) : (
          <p
            data-testid="reminder-message-preview"
            className="rounded-xl border border-zinc-200 bg-[#F8F9FA] p-3 text-[13px] leading-relaxed whitespace-pre-wrap text-[#18181B] dark:border-white/10 dark:bg-white/5 dark:text-[#E4E4E7]"
          >
            {messageText}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={liveWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="reminder-whatsapp-link"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#18181B] dark:hover:bg-zinc-200"
        >
          <Send className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Enviar por WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={handleCopy}
          data-testid="reminder-copy-button"
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#18181B] transition-colors hover:bg-zinc-100 dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D]" strokeWidth={2.2} />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Copiar</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsEditing((prev) => !prev)}
          data-testid="reminder-edit-toggle"
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#18181B] transition-colors hover:bg-zinc-100 dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
        >
          <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{isEditing ? 'Listo' : 'Editar mensaje'}</span>
        </button>
      </div>
    </div>
  );
};

interface ChatDebtorsRankingCardProps {
  payload: ChatDebtorsRankingPayload;
  onOpenLibreta: () => void;
}

export const ChatDebtorsRankingCard: React.FC<ChatDebtorsRankingCardProps> = ({
  payload,
  onOpenLibreta,
}) => {
  return (
    <button
      type="button"
      onClick={onOpenLibreta}
      data-testid="chat-debtors-ranking-card"
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:bg-[#FAFAFB] active:scale-[0.99] dark:hover:bg-white/6`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <BookOpen className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>{payload.title}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" />
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-white/10">
        <span className="text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
          Total pendiente
        </span>
        <div className="text-right">
          <span className="text-[16px] font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.totalPendingUsd)} USD
          </span>
          <p className="text-[11.5px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
            Ref. Bs. {formatVesAmount(payload.totalPendingVes)}
          </p>
        </div>
      </div>

      {payload.entries.length === 0 ? (
        <p className="mt-3 text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
          No hay deudas pendientes registradas.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-2">
          {payload.entries.map((entry) => (
            <li
              key={`${entry.rank}_${entry.customerName}`}
              className="flex items-center justify-between gap-2 text-[13px]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[11px] font-bold text-[#18181B] dark:bg-white/10 dark:text-[#F4F4F5]">
                  {entry.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {entry.customerName}
                  </p>
                  <p className="truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    {entry.status === 'overdue'
                      ? `En mora${entry.overdueDays ? ` · ${entry.overdueDays}d` : ''}`
                      : `Cobro ${entry.dueDateLabel}`}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                  ${formatDebtAmount(entry.totalDebtUsd)}
                </p>
                <p className="text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                  Bs. {formatVesAmount(entry.totalDebtVes)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </button>
  );
};

interface ChatInventoryStockCardProps {
  payload: ChatInventoryStockPayload;
  onOpenInventory: () => void;
}

export const ChatInventoryStockCard: React.FC<ChatInventoryStockCardProps> = ({
  payload,
  onOpenInventory,
}) => {
  return (
    <button
      type="button"
      onClick={onOpenInventory}
      data-testid="chat-inventory-stock-card"
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:bg-[#FAFAFB] active:scale-[0.99] dark:hover:bg-white/6`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <Package className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>Inventario · {payload.query}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" />
      </div>

      <div className="mt-2 flex items-center justify-between text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
        <span>{payload.items.length} producto(s)</span>
        <span className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
          {payload.totalUnits} und. disponibles
        </span>
      </div>

      {payload.items.length === 0 ? (
        <p className="mt-2.5 text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
          No se encontraron productos para esta búsqueda.
        </p>
      ) : (
        <ul className="mt-2.5 space-y-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
          {payload.items.slice(0, 6).map((item) => {
            const stockToneClass =
              item.stockStatusLabel === 'Disponible'
                ? 'bg-[#DCFCE7] text-[#166534] dark:bg-emerald-500/20 dark:text-emerald-300'
                : item.stockStatusLabel === 'Stock bajo'
                  ? 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-500/20 dark:text-amber-300'
                  : item.stockStatusLabel === 'Pre-orden'
                    ? 'bg-[#EDE9FE] text-[#5B21B6] dark:bg-violet-500/20 dark:text-violet-300'
                    : 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-500/20 dark:text-rose-300';

            return (
              <li
                key={item.id}
                className="flex items-start justify-between gap-2 text-[13px]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {item.name}
                  </p>
                  <p className="truncate text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">
                    {item.category} · Talla {item.sizes}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${stockToneClass}`}
                    >
                      {item.isPreorder ? 'Pre-orden' : `${item.stock} und.`}
                    </span>
                    <span className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                      ${formatDebtAmount(item.priceUsd)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                    Ref. Bs. {formatVesAmount(item.priceVes)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </button>
  );
};

interface ChatBulkPricePreviewCardProps {
  payload: ChatBulkPricePreviewPayload;
  onApply: (
    updates: Array<{ productId: string; newPriceUsd: number }>
  ) => Promise<void>;
}

export const ChatBulkPricePreviewCard: React.FC<
  ChatBulkPricePreviewCardProps
> = ({ payload, onApply }) => {
  const [status, setStatus] = useState<'pending' | 'applying' | 'applied' | 'cancelled'>(
    payload.initialStatus ?? 'pending'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleApply = async () => {
    if (status !== 'pending') return;
    setErrorMsg(null);
    setStatus('applying');
    try {
      await onApply(
        payload.updates.map((u) => ({
          productId: u.productId,
          newPriceUsd: u.newPriceUsd,
        }))
      );
      setStatus('applied');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudieron aplicar los cambios.'
      );
      setStatus('pending');
    }
  };

  return (
    <div
      data-testid="chat-bulk-price-preview-card"
      className={CHAT_CARD_SURFACE_CLASS}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <Tag className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>Ajuste masivo de precios</span>
        </span>
        <span className="rounded-full bg-[#EDE9FE] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#5B21B6] dark:bg-violet-500/20 dark:text-violet-300">
          {payload.adjustmentLabel}
        </span>
      </div>

      <p className="mt-1.5 text-[12.5px] text-[#71717A] dark:text-[#A1A1AA]">
        Vista previa para <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">{payload.queryLabel}</span> ({payload.updates.length} producto{payload.updates.length === 1 ? '' : 's'})
      </p>

      <ul className="mt-2.5 space-y-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
        {payload.updates.slice(0, 8).map((item) => (
          <li
            key={item.productId}
            className="flex items-center justify-between gap-2 text-[12.5px]"
          >
            <span className="min-w-0 truncate font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {item.name}
            </span>
            <div className="shrink-0 text-right tabular-nums">
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-[#71717A] line-through dark:text-[#A1A1AA]">
                  ${formatDebtAmount(item.oldPriceUsd)}
                </span>
                <span className="text-[#71717A]">→</span>
                <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  ${formatDebtAmount(item.newPriceUsd)}
                </span>
              </div>
              <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Bs. {formatVesAmount(item.newPriceVes)}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {errorMsg && (
        <p className="mt-2.5 text-[12px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
          {errorMsg}
        </p>
      )}

      {status === 'applied' ? (
        <div
          data-testid="bulk-price-applied-badge"
          className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-2 text-[12.5px] font-semibold text-[#166534] dark:bg-emerald-500/20 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Cambios aplicados en Supabase ({payload.updates.length} actualizado
            {payload.updates.length === 1 ? '' : 's'})
          </span>
        </div>
      ) : status === 'cancelled' ? (
        <div
          data-testid="bulk-price-cancelled-badge"
          className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-3 py-2 text-[12.5px] font-medium text-[#52525B] dark:bg-white/10 dark:text-[#A1A1AA]"
        >
          <X className="h-4 w-4 shrink-0" />
          <span>Ajuste cancelado — sin cambios en inventario</span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={status === 'applying'}
            onClick={handleApply}
            data-testid="bulk-price-apply-button"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 dark:bg-white dark:text-[#18181B] dark:hover:bg-zinc-200"
          >
            {status === 'applying' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Aplicando...</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Aplicar cambios</span>
              </>
            )}
          </button>
          <button
            type="button"
            disabled={status === 'applying'}
            onClick={() => setStatus('cancelled')}
            data-testid="bulk-price-cancel-button"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[12.5px] font-medium text-[#18181B] transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <span>Cancelar</span>
          </button>
        </div>
      )}
    </div>
  );
};

interface ChatSaleCompletedCardProps {
  payload: ChatSaleCompletedPayload;
  onOpenCustomer: () => void;
}

export const ChatSaleCompletedCard: React.FC<ChatSaleCompletedCardProps> = ({
  payload,
  onOpenCustomer,
}) => {
  return (
    <button
      type="button"
      onClick={onOpenCustomer}
      data-testid="chat-sale-completed-card"
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:bg-[#FAFAFB] active:scale-[0.99] dark:hover:bg-white/6`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#15803D] dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
          <span>{payload.paymentLabel}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {payload.customerName}
        </span>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
            payload.statusLabel
          )}`}
        >
          {payload.isNewClient ? 'Nuevo · Al día' : payload.statusLabel}
        </span>
      </div>

      <ul className="mt-2.5 space-y-1.5 border-t border-zinc-200 pt-2.5 text-[13px] dark:border-white/10">
        {payload.items.map((item, idx) => (
          <li
            key={`${item.name}_${idx}`}
            className="flex items-center justify-between gap-2"
          >
            <span className="min-w-0 truncate text-[#3F3F46] dark:text-[#D4D4D8]">
              {item.quantity > 1 ? `${item.name} (x${item.quantity})` : item.name}
              {typeof item.remainingStock === 'number' && (
                <span className="ml-1.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  · quedan {item.remainingStock}
                </span>
              )}
            </span>
            <span className="shrink-0 font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
              ${formatDebtAmount(item.subtotalUsd)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-2.5 flex items-baseline justify-between border-t border-zinc-200 pt-2 dark:border-white/10">
        <span className="text-[12.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
          Total pagado ({payload.dateLabel})
        </span>
        <div className="text-right tabular-nums">
          <span className="text-[16px] font-bold text-[#18181B] dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.totalUsd)} USD
          </span>
          <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            Ref. Bs. {formatVesAmount(payload.totalVes)}
          </p>
        </div>
      </div>
    </button>
  );
};

interface ChatDailyFinancialReportCardProps {
  payload: ChatDailyFinancialReportPayload;
  onOpenLibreta: () => void;
}

export const ChatDailyFinancialReportCard: React.FC<
  ChatDailyFinancialReportCardProps
> = ({ payload, onOpenLibreta }) => {
  return (
    <button
      type="button"
      onClick={onOpenLibreta}
      data-testid="chat-daily-financial-report-card"
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:bg-[#FAFAFB] active:scale-[0.99] dark:hover:bg-white/6`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>Caja diaria · {payload.dateLabel}</span>
        </span>
        <ArrowUpRight className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" />
      </div>

      <div className="mt-2.5 rounded-xl bg-[#F4F4F5] px-3 py-2.5 dark:bg-white/6">
        <p className="text-[11.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
          Ingresos totales en caja hoy
        </p>
        <div className="mt-0.5 flex items-baseline justify-between gap-2 tabular-nums">
          <span className="text-[20px] font-bold text-[#18181B] dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.totalIncomeUsd)} USD
          </span>
          <span className="text-[12px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
            Bs. {formatVesAmount(payload.totalIncomeVes)}
          </span>
        </div>
      </div>

      <dl className="mt-3 space-y-1.5 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">
            Ventas contado ({payload.cashSalesCount})
          </dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.cashSalesUsd)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">
            Abonos cobrados ({payload.collectionsCount})
          </dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.collectionsPaidUsd)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-[#71717A] dark:text-[#A1A1AA]">
            Fiado otorgado hoy ({payload.newCreditCount})
          </dt>
          <dd className="font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
            ${formatDebtAmount(payload.newCreditUsd)}
          </dd>
        </div>

        <div className="flex items-start justify-between gap-2 border-t border-zinc-200 pt-2 dark:border-white/10">
          <dt className="text-[#52525B] dark:text-[#D4D4D8]">
            Por cobrar ({payload.activeDebtorsCount} cliente
            {payload.activeDebtorsCount === 1 ? '' : 's'})
          </dt>
          <dd className="text-right tabular-nums">
            <span className="font-bold text-[#18181B] dark:text-[#F4F4F5]">
              ${formatDebtAmount(payload.pendingReceivablesUsd)} USD
            </span>
            <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Ref. Bs. {formatVesAmount(payload.pendingReceivablesVes)}
            </p>
          </dd>
        </div>
      </dl>
    </button>
  );
};

interface ChatCriticalStockAlertCardProps {
  payload: ChatCriticalStockAlertPayload;
}

export const ChatCriticalStockAlertCard: React.FC<
  ChatCriticalStockAlertCardProps
> = ({ payload }) => {
  const [showOrderList, setShowOrderList] = useState(false);
  const [copiedList, setCopiedList] = useState(false);

  const handleCopyList = async () => {
    try {
      await navigator.clipboard.writeText(payload.supplierOrderText);
      setCopiedList(true);
      window.setTimeout(() => setCopiedList(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div
      data-testid="chat-critical-stock-alert-card"
      className={CHAT_CARD_SURFACE_CLASS}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#B45309] dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Stock crítico (&lt; {payload.threshold} und.)</span>
        </span>
        <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400E] dark:bg-amber-500/20 dark:text-amber-300">
          {payload.items.length} artículo{payload.items.length === 1 ? '' : 's'}
        </span>
      </div>

      {payload.items.length === 0 ? (
        <p className="mt-2.5 text-[13px] text-[#52525B] dark:text-[#A1A1AA]">
          Todos tus productos físicos tienen al menos {payload.threshold} unidades en inventario.
        </p>
      ) : (
        <>
          <ul className="mt-2.5 space-y-2 border-t border-zinc-200 pt-2.5 dark:border-white/10">
            {payload.items.slice(0, 8).map((item) => (
              <li
                key={item.productId}
                className="flex items-center justify-between gap-2 text-[13px]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {item.name}
                  </p>
                  <p className="truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    {item.category} · Talla {item.sizes}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.stock === 0
                        ? 'bg-[#FEE2E2] text-[#991B1B] dark:bg-rose-500/20 dark:text-rose-300'
                        : 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-500/20 dark:text-amber-300'
                    }`}
                  >
                    {item.stock === 0 ? 'Agotado' : `${item.stock} und.`}
                  </span>
                  <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Sugerido +{item.suggestedOrderQty}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowOrderList((prev) => !prev)}
              data-testid="generate-supplier-list-button"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#27272A] dark:bg-white dark:text-[#18181B] dark:hover:bg-zinc-200"
            >
              <ClipboardList className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                {showOrderList
                  ? 'Ocultar lista de compras'
                  : 'Generar lista de compras para proveedor'}
              </span>
            </button>
          </div>

          {showOrderList && (
            <div
              data-testid="supplier-purchase-list-panel"
              className="mt-3 rounded-xl border border-zinc-200 bg-[#F8F9FA] p-3 dark:border-white/10 dark:bg-white/5"
            >
              <pre className="font-sans text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#18181B] dark:text-[#E4E4E7]">
                {payload.supplierOrderText}
              </pre>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyList}
                  data-testid="supplier-list-copy-button"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#18181B] hover:bg-zinc-100 dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5]"
                >
                  {copiedList ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                      <span>Lista copiada</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar pedido</span>
                    </>
                  )}
                </button>
                <a
                  href={payload.supplierWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="supplier-list-whatsapp-link"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#166534]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Enviar WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

interface ChatNoteItemsAddedCardProps {
  payload: ChatNoteItemsAddedPayload;
  onOpenNotas: () => void;
}

export const ChatNoteItemsAddedCard: React.FC<ChatNoteItemsAddedCardProps> = ({
  payload,
  onOpenNotas,
}) => {
  return (
    <button
      type="button"
      onClick={onOpenNotas}
      aria-label={`Abrir Notas: ${payload.groupTitle}`}
      data-testid="chat-note-items-added-card"
      className={`group ${CHAT_CARD_SURFACE_CLASS} transition-colors hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:hover:bg-white/6`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <ListChecks className="h-3.5 w-3.5" strokeWidth={1.9} />
          <span>{payload.createdGroup ? 'Nueva lista en Notas' : 'Notas actualizadas'}</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#F4F4F5]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {payload.groupTitle}
        </span>
        <span className="shrink-0 rounded-full bg-[#F4F4F5] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#52525B] tabular-nums dark:bg-white/10 dark:text-[#D4D4D8]">
          {payload.completedCount}/{payload.totalCount} listos
        </span>
      </div>

      <ul className="mt-2.5 space-y-1.5 border-t border-zinc-200 pt-2.5 text-[13px] dark:border-white/10">
        {payload.addedItems.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-2 text-[#18181B] dark:text-[#E4E4E7]"
          >
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#C4C0CE] dark:border-white/30" />
            <span className="truncate">{item.text}</span>
          </li>
        ))}
      </ul>
    </button>
  );
};
