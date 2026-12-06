import React, { useEffect, useMemo, useState } from 'react';
import {
  Folder,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { DebtItem } from '../types/wopy';
import { MAIN_CARD_BORDER_CLASS } from '../utils/cardStyles';
import {
  buildWhatsAppReminderUrl,
  convertUsdToVes,
  formatDebtAmount,
  formatOverdueBadgeLabel,
  formatProductsCountLabel,
  formatVesAmount,
} from '../utils/debtLogic';
import { resolveCategoryIconKind } from '../utils/inventoryLogic';
import { CategoryIcon } from './CategoryIcon';

const WhatsAppOutlineGlyph: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.31 20.62C8.76 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.04 20.01C10.55 20.01 9.09 19.61 7.82 18.85L7.52 18.67L4.4 19.49L5.23 16.45L5.03 16.14C4.2 14.82 3.76 13.38 3.76 11.91C3.76 7.35 7.47 3.64 12.04 3.64C14.25 3.64 16.33 4.5 17.89 6.07C19.45 7.63 20.31 9.71 20.31 11.92C20.31 16.48 16.6 20.01 12.04 20.01ZM16.58 13.94C16.33 13.82 15.11 13.22 14.88 13.13C14.65 13.05 14.48 13.01 14.32 13.26C14.15 13.5 13.68 14.06 13.53 14.23C13.39 14.39 13.24 14.41 12.99 14.29C12.74 14.17 11.94 13.9 10.99 13.05C10.25 12.39 9.75 11.58 9.61 11.33C9.46 11.08 9.59 10.95 9.72 10.82C9.83 10.71 9.97 10.53 10.09 10.39C10.22 10.24 10.26 10.14 10.34 9.97C10.42 9.81 10.38 9.66 10.32 9.54C10.26 9.41 9.76 8.19 9.55 7.7C9.35 7.22 9.15 7.29 8.99 7.28H8.52C8.35 7.28 8.08 7.34 7.85 7.59C7.62 7.84 6.98 8.44 6.98 9.66C6.98 10.88 7.87 12.06 7.99 12.22C8.12 12.39 9.74 14.89 12.23 15.96C12.82 16.22 13.28 16.37 13.64 16.49C14.23 16.68 14.77 16.65 15.2 16.59C15.68 16.52 16.67 15.99 16.88 15.41C17.08 14.83 17.08 14.34 17.02 14.23C16.96 14.13 16.81 14.07 16.58 13.94Z" />
  </svg>
);

interface DebtDetailModalProps {
  debt: DebtItem | null;
  bcvRate: number;
  phoneDigits?: string;
  onClose: () => void;
  onRegisterPayment: (
    debt: DebtItem,
    amountUsd: number,
    paymentDateIso?: string
  ) => Promise<void>;
  onAddMore: (debt: DebtItem) => void;
  onEdit: (debt: DebtItem) => void;
  onArchive: (debt: DebtItem) => Promise<void>;
  onRestore?: (debt: DebtItem) => Promise<void>;
  onDelete: (debt: DebtItem) => Promise<void>;
}

export const DebtDetailModal: React.FC<DebtDetailModalProps> = ({
  debt,
  bcvRate,
  phoneDigits,
  onClose,
  onRegisterPayment,
  onAddMore,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const [isRendered, setIsRendered] = useState(Boolean(debt));
  const [isVisible, setIsVisible] = useState(false);
  const [activeDebt, setActiveDebt] = useState<DebtItem | null>(debt);

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [isBusyAction, setIsBusyAction] = useState(false);

  useEffect(() => {
    if (debt) {
      setActiveDebt(debt);
      setIsPaymentOpen(false);
      setPaymentError(null);
      setIsConfirmDeleteOpen(false);
      setIsBusyAction(false);
      setIsRendered(true);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => {
      setIsRendered(false);
      setActiveDebt(null);
      setIsPaymentOpen(false);
      setIsConfirmDeleteOpen(false);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [debt]);

  useEffect(() => {
    if (!debt) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isConfirmDeleteOpen) {
          setIsConfirmDeleteOpen(false);
        } else if (isPaymentOpen) {
          setIsPaymentOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [debt, isConfirmDeleteOpen, isPaymentOpen, onClose]);

  const displayDebt = debt ?? activeDebt;

  const parsedPaymentAmount = useMemo(() => {
    const num = Number(paymentAmountInput.replace(',', '.').trim());
    return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
  }, [paymentAmountInput]);

  const paymentVesPreview = useMemo(
    () => convertUsdToVes(parsedPaymentAmount, bcvRate),
    [parsedPaymentAmount, bcvRate]
  );

  if (!isRendered || !displayDebt) return null;

  const initialAmount =
    displayDebt.initialAmountUsd !== undefined
      ? displayDebt.initialAmountUsd
      : Math.round(
          (displayDebt.amountUsd + (displayDebt.paidAmountUsd ?? 0)) * 100
        ) / 100;
  const paidAmount = displayDebt.paidAmountUsd ?? 0;
  const lastPaymentLabel = displayDebt.lastPaymentDateLabel || 'Sin abonos';
  const whatsappUrl = buildWhatsAppReminderUrl(displayDebt, bcvRate, phoneDigits);

  const itemsList =
    displayDebt.items && displayDebt.items.length > 0
      ? displayDebt.items
      : [
          {
            name: 'Compra fiada',
            quantity: 1,
            priceUsd: initialAmount,
            iconKey: 'tag' as const,
          },
        ];

  const totalProductsCount = itemsList.reduce(
    (sum, item) => sum + Math.max(1, item.quantity || 1),
    0
  );

  let badgeText = 'Pendiente';
  let badgeClass =
    'bg-[#F7E89E] text-[#57450C] dark:bg-[#4A3B12] dark:text-[#FDE68A]';

  if (displayDebt.isArchived) {
    badgeText = 'Archivada';
    badgeClass =
      'bg-[#ECEEF2] text-[#4B5563] dark:bg-white/15 dark:text-[#D4D4D8]';
  } else if (displayDebt.status === 'overdue') {
    badgeText = formatOverdueBadgeLabel(displayDebt.overdueDays);
    badgeClass =
      'bg-[#F5B0AA] text-[#4E1614] dark:bg-[#5B2129] dark:text-[#FECACA]';
  } else if (displayDebt.amountUsd <= 0) {
    badgeText = 'Al día';
    badgeClass =
      'bg-[#CBEFD2] text-[#174B27] dark:bg-[#194028] dark:text-[#BBF7D0]';
  }

  const handleOpenPayment = () => {
    setPaymentAmountInput('');
    setPaymentError(null);
    setIsPaymentOpen(true);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedPaymentAmount <= 0 || isSubmittingPayment) {
      setPaymentError('Ingresa un monto mayor a $0 USD.');
      return;
    }
    setPaymentError(null);
    setIsSubmittingPayment(true);
    try {
      await onRegisterPayment(displayDebt, parsedPaymentAmount);
      setIsPaymentOpen(false);
    } catch (err) {
      setPaymentError(
        err instanceof Error
          ? err.message
          : 'No se pudo registrar el abono en Supabase.'
      );
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleArchiveOrRestore = async () => {
    if (isBusyAction) return;
    setIsBusyAction(true);
    try {
      if (displayDebt.isArchived && onRestore) {
        await onRestore(displayDebt);
      } else {
        await onArchive(displayDebt);
      }
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isBusyAction) return;
    setIsBusyAction(true);
    try {
      await onDelete(displayDebt);
    } finally {
      setIsBusyAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debt-detail-modal-title"
      data-testid="debt-detail-modal"
    >
      {/* Full-Screen Modal Container (h-full w-full rounded-none) */}
      <div
        data-testid="debt-detail-sheet"
        className={`relative z-10 flex h-full w-full flex-col rounded-none bg-white pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] dark:bg-[#19191F] ${
          isVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Top Header: ✕ left, Customer Name + Status Badge centered */}
        <header className="shrink-0">
          <div className="relative mx-auto flex w-full max-w-2xl items-start justify-between px-3 pt-2.5 pb-2 sm:px-5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle"
              data-testid="close-debt-detail-button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>

            <div className="flex min-w-0 flex-1 flex-col items-center px-2 pt-1 text-center">
              <h2
                id="debt-detail-modal-title"
                data-testid="debt-detail-customer-name"
                className="max-w-full truncate text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
              >
                {displayDebt.customerName}
              </h2>
              <span
                data-testid="debt-detail-status-badge"
                className={`mt-1 inline-flex items-center rounded-full px-3 py-0.5 text-[12px] font-medium whitespace-nowrap ${badgeClass}`}
              >
                {badgeText}
              </span>
            </div>

            <div className="h-10 w-10 shrink-0" aria-hidden="true" />
          </div>
        </header>

        {/* Scrollable Financial Breakdown + Product Cards */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
          <div className="mx-auto w-full max-w-2xl">
            <dl
              className="divide-y divide-[#EFEFF4] text-[14.5px] dark:divide-white/10"
              data-testid="debt-detail-breakdown"
            >
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">
                  Cuenta inicial
                </dt>
                <dd
                  data-testid="debt-detail-initial-amount"
                  className="font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  ${formatDebtAmount(initialAmount)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">Abonó</dt>
                <dd
                  data-testid="debt-detail-paid-amount"
                  className="font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  ${formatDebtAmount(paidAmount)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">Te debe</dt>
                <dd
                  data-testid="debt-detail-remaining-amount"
                  className="font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  ${formatDebtAmount(displayDebt.amountUsd)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">
                  Fecha último abono
                </dt>
                <dd
                  data-testid="debt-detail-last-payment"
                  className="font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  {lastPaymentLabel}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">
                  Fecha de pago
                </dt>
                <dd
                  data-testid="debt-detail-due-date"
                  className="font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  {displayDebt.dueDateLabel}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-[#71717A] dark:text-[#A1A1AA]">
                  Producto fiado
                </dt>
                <dd
                  data-testid="debt-detail-product-count"
                  className="font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  {formatProductsCountLabel(totalProductsCount)}
                </dd>
              </div>
            </dl>

            {/* Product Card(s) */}
            <div className="mt-2.5 space-y-2" data-testid="debt-detail-products-list">
              {itemsList.map((item, idx) => {
                const iconKind =
                  item.iconKey ??
                  resolveCategoryIconKind(item.category, item.name);
                const qty = Math.max(1, item.quantity || 1);
                const linePrice =
                  typeof item.priceUsd === 'number' && Number.isFinite(item.priceUsd)
                    ? Math.round(item.priceUsd * qty * 100) / 100
                    : itemsList.length === 1
                      ? initialAmount
                      : 0;

                return (
                  <div
                    key={`${item.name}_${idx}`}
                    data-testid={`debt-detail-product-card-${idx}`}
                    className={`flex items-center justify-between gap-3 rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-3.5 py-2.5 dark:bg-white/5`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F2F6] text-[#18181B] dark:bg-white/10 dark:text-[#F4F4F5]">
                        <CategoryIcon kind={iconKind} className="h-5 w-5" />
                      </div>
                      <span className="truncate text-[14.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {qty > 1 ? `${item.name} (x${qty})` : item.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-[15px] font-semibold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                      ${formatDebtAmount(linePrice)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fixed Bottom Thumb-Friendly Action Bar */}
        <footer
          data-testid="debt-detail-footer"
          className="shrink-0 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 dark:bg-[#19191F]"
        >
          <div className="mx-auto w-full max-w-2xl">
            {/* Primary CTA Button */}
            {!displayDebt.isArchived && displayDebt.amountUsd > 0 && (
              <button
                type="button"
                onClick={handleOpenPayment}
                data-testid="debt-detail-register-payment-button"
                className="mb-4 flex w-full items-center justify-center rounded-2xl bg-[#1C1C1C] px-5 py-3.5 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
              >
                Registrar Abono
              </button>
            )}

            {/* Bottom 5 Circular Quick Actions */}
            <div
              className="grid grid-cols-5 gap-1.5"
              data-testid="debt-detail-quick-actions"
            >
              {/* 1. Fiar más */}
              <button
                type="button"
                onClick={() => onAddMore(displayDebt)}
                disabled={isBusyAction}
                data-testid="debt-action-add-more"
                className="group flex flex-col items-center focus-visible:outline-none"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#1C1C1C] bg-white text-[#18181B] transition-colors group-hover:bg-[#F3F2F6] group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-[#EAE7F2] dark:border-white/35 dark:bg-white/5 dark:text-[#F4F4F5] dark:group-hover:bg-white/12">
                  <Plus className="h-5 w-5" strokeWidth={1.85} />
                </span>
                <span className="mt-1.5 text-[12px] font-medium text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
                  Fiar más
                </span>
              </button>

              {/* 2. Recordar (WhatsApp) */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="debt-action-remind"
                aria-label={`Enviar recordatorio por WhatsApp a ${displayDebt.customerName}`}
                className="group flex flex-col items-center focus-visible:outline-none"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#1C1C1C] bg-white text-[#18181B] transition-colors group-hover:bg-[#F3F2F6] group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-[#EAE7F2] dark:border-white/35 dark:bg-white/5 dark:text-[#F4F4F5] dark:group-hover:bg-white/12">
                  <WhatsAppOutlineGlyph className="h-5 w-5" />
                </span>
                <span className="mt-1.5 text-[12px] font-medium text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
                  Recordar
                </span>
              </a>

              {/* 3. Editar */}
              <button
                type="button"
                onClick={() => onEdit(displayDebt)}
                disabled={isBusyAction}
                data-testid="debt-action-edit"
                className="group flex flex-col items-center focus-visible:outline-none"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#1C1C1C] bg-white text-[#18181B] transition-colors group-hover:bg-[#F3F2F6] group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-[#EAE7F2] dark:border-white/35 dark:bg-white/5 dark:text-[#F4F4F5] dark:group-hover:bg-white/12">
                  <Pencil className="h-[18px] w-[18px]" strokeWidth={1.85} />
                </span>
                <span className="mt-1.5 text-[12px] font-medium text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
                  Editar
                </span>
              </button>

              {/* 4. Archivar / Restaurar */}
              <button
                type="button"
                onClick={() => void handleArchiveOrRestore()}
                disabled={isBusyAction}
                data-testid="debt-action-archive"
                className="group flex flex-col items-center focus-visible:outline-none disabled:opacity-50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#1C1C1C] bg-white text-[#18181B] transition-colors group-hover:bg-[#F3F2F6] group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-[#EAE7F2] dark:border-white/35 dark:bg-white/5 dark:text-[#F4F4F5] dark:group-hover:bg-white/12">
                  {displayDebt.isArchived ? (
                    <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.85} />
                  ) : (
                    <Folder className="h-[18px] w-[18px]" strokeWidth={1.85} />
                  )}
                </span>
                <span className="mt-1.5 text-[12px] font-medium text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
                  {displayDebt.isArchived ? 'Restaurar' : 'Archivar'}
                </span>
              </button>

              {/* 5. Eliminar */}
              <button
                type="button"
                onClick={() => setIsConfirmDeleteOpen(true)}
                disabled={isBusyAction}
                data-testid="debt-action-delete"
                className="group flex flex-col items-center focus-visible:outline-none disabled:opacity-50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#1C1C1C] bg-white text-[#18181B] transition-colors group-hover:bg-[#FEE2E2] group-hover:border-[#DC2626] group-hover:text-[#DC2626] group-active:scale-95 group-focus-visible:ring-4 group-focus-visible:ring-[#EAE7F2] dark:border-white/35 dark:bg-white/5 dark:text-[#F4F4F5] dark:group-hover:bg-[#5B2129] dark:group-hover:text-[#FECACA]">
                  <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.85} />
                </span>
                <span className="mt-1.5 text-[12px] font-medium text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]">
                  Eliminar
                </span>
              </button>
            </div>
          </div>
        </footer>

        {/* Inline Sub-Modal: Registrar Abono (Full-Screen matching RegisterDebtSheet) */}
        {isPaymentOpen && (
          <div
            data-testid="register-payment-modal"
            className="absolute inset-0 z-20 flex flex-col rounded-none bg-white pt-[env(safe-area-inset-top)] dark:bg-[#19191F]"
          >
            <header className="shrink-0">
              <div className="relative mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => setIsPaymentOpen(false)}
                  aria-label="Volver al detalle"
                  data-testid="close-payment-modal-button"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#18181B] hover:bg-[#F3F2F6] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" strokeWidth={2} />
                </button>
                <h3 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  Registrar Abono
                </h3>
                <div className="h-10 w-10" aria-hidden="true" />
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
              <form
                id="register-payment-form"
                onSubmit={handleSubmitPayment}
                className="mx-auto w-full max-w-2xl space-y-4"
              >
                <div className="rounded-2xl bg-[#F8F9FA] px-4 py-3 text-[13.5px] dark:bg-white/5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#71717A] dark:text-[#A1A1AA]">
                      Cliente
                    </span>
                    <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                      {displayDebt.customerName}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[#71717A] dark:text-[#A1A1AA]">
                      Saldo pendiente
                    </span>
                    <span className="font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                      ${formatDebtAmount(displayDebt.amountUsd)} USD
                    </span>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="payment-amount-input"
                      className="text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                    >
                      Monto del abono
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentAmountInput(String(displayDebt.amountUsd))
                      }
                      data-testid="pay-full-balance-button"
                      className="text-[12.5px] font-semibold text-[#7C5CFC] hover:underline"
                    >
                      Abonar todo (${formatDebtAmount(displayDebt.amountUsd)})
                    </button>
                  </div>
                  <div className="relative flex h-[50px] items-center rounded-2xl border border-[#71717A]/70 bg-white transition-all focus-within:border-[#1C1C1C]/80 focus-within:ring-4 focus-within:ring-[#EAE7F2] dark:border-white/25 dark:bg-white/5 dark:focus-within:border-white/60 dark:focus-within:ring-white/12">
                    <input
                      id="payment-amount-input"
                      data-testid="payment-amount-input"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      autoFocus
                      value={paymentAmountInput}
                      onChange={(e) => {
                        setPaymentAmountInput(e.target.value);
                        setPaymentError(null);
                      }}
                      placeholder="0"
                      className="h-full w-full bg-transparent pl-4 pr-14 text-[16px] font-semibold text-[#18181B] tabular-nums placeholder:text-[#9A96A3] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:text-[#F4F4F5]"
                    />
                    <span className="pointer-events-none absolute right-4 text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                      USD
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                    Ref. Bs. {formatVesAmount(paymentVesPreview)}
                  </p>
                  {paymentError && (
                    <p className="mt-1.5 text-[12.5px] font-medium text-[#DC2626]">
                      {paymentError}
                    </p>
                  )}
                </div>
              </form>
            </div>

            <footer className="shrink-0 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 dark:bg-[#19191F]">
              <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSubmittingPayment}
                  onClick={() => setIsPaymentOpen(false)}
                  className="rounded-2xl border border-[#1C1C1C] bg-white py-3.5 text-[15px] font-semibold text-[#18181B] transition-colors hover:bg-[#F3F2F6] dark:border-white/30 dark:bg-transparent dark:text-[#F4F4F5]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form="register-payment-form"
                  disabled={parsedPaymentAmount <= 0 || isSubmittingPayment}
                  data-testid="confirm-payment-button"
                  className={`rounded-2xl py-3.5 text-[15px] font-semibold transition-colors ${
                    parsedPaymentAmount > 0 && !isSubmittingPayment
                      ? 'bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'cursor-not-allowed bg-gray-100 text-gray-400 dark:bg-white/8 dark:text-white/30'
                  }`}
                >
                  {isSubmittingPayment ? 'Guardando...' : 'Confirmar Abono'}
                </button>
              </div>
            </footer>
          </div>
        )}

        {/* Inline Confirmation: Eliminar deuda */}
        {isConfirmDeleteOpen && (
          <div
            data-testid="confirm-delete-debt-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center rounded-none bg-black/35 p-5 backdrop-blur-[1px]"
          >
            <div className="w-full max-w-[330px] rounded-2xl bg-white p-5 shadow-xl dark:bg-[#22222A]">
              <h3 className="text-[16px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                ¿Eliminar esta deuda?
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                Se eliminará el registro de deuda de {displayDebt.customerName} por $
                {formatDebtAmount(displayDebt.amountUsd)} USD de forma permanente.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isBusyAction}
                  onClick={() => setIsConfirmDeleteOpen(false)}
                  data-testid="cancel-delete-debt-button"
                  className="rounded-xl border border-[#DFDCE6] bg-white py-2.5 text-[14px] font-semibold text-[#18181B] hover:bg-[#F3F2F6] dark:border-white/20 dark:bg-transparent dark:text-[#F4F4F5]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isBusyAction}
                  onClick={() => void handleConfirmDelete()}
                  data-testid="confirm-delete-debt-button"
                  className="rounded-xl bg-[#DC2626] py-2.5 text-[14px] font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50"
                >
                  {isBusyAction ? 'Eliminando...' : 'Eliminar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
