import React, { useEffect, useState } from 'react';
import { Archive, Calendar, RotateCcw, X } from 'lucide-react';
import type { DebtItem } from '../types/wopy';
import { MAIN_CARD_BORDER_CLASS } from '../utils/cardStyles';
import {
  convertUsdToVes,
  formatAbbreviatedSpanishDate,
  formatDebtAmount,
  formatOverdueBadgeLabel,
  formatVesAmount,
} from '../utils/debtLogic';

interface ArchivedDebtsModalProps {
  isOpen: boolean;
  archivedDebts: DebtItem[];
  bcvRate: number;
  onClose: () => void;
  onSelectDebt: (debt: DebtItem) => void;
  onRestoreDebt: (debt: DebtItem) => Promise<void>;
}

export const ArchivedDebtsModal: React.FC<ArchivedDebtsModalProps> = ({
  isOpen,
  archivedDebts,
  bcvRate,
  onClose,
  onSelectDebt,
  onRestoreDebt,
}) => {
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setIsVisible(false);
    const timer = window.setTimeout(() => setIsRendered(false), 240);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isRendered) return null;

  const handleRestoreClick = async (
    e: React.MouseEvent,
    debt: DebtItem
  ) => {
    e.stopPropagation();
    if (restoringId) return;
    setRestoringId(debt.id);
    try {
      await onRestoreDebt(debt);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archived-debts-title"
      data-testid="archived-debts-modal"
    >
      <div
        className={`relative z-10 flex h-full w-full flex-col bg-white pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] dark:bg-[#111115] ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <header className="shrink-0 bg-white/95 backdrop-blur-sm dark:bg-[#111115]/95">
          <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar deudas archivadas"
              data-testid="close-archived-debts-button"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>

            <h2
              id="archived-debts-title"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[17px] font-bold tracking-tight text-[#18181B] whitespace-nowrap dark:text-[#F4F4F5]"
            >
              Deudas archivadas
            </h2>

            <div className="h-11 w-11" aria-hidden="true" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 pt-2 pb-10 sm:px-6">
          <div className="mx-auto w-full max-w-2xl">
            <p className="mb-3 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
              {archivedDebts.length === 1
                ? '1 deuda archivada'
                : `${archivedDebts.length} deudas archivadas`}
            </p>

            {archivedDebts.length === 0 ? (
              <div
                data-testid="archived-debts-empty"
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-12 text-center dark:border-white/15"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F2F6] text-[#71717A] dark:bg-white/10 dark:text-[#A1A1AA]">
                  <Archive className="h-5 w-5" strokeWidth={1.85} />
                </div>
                <p className="mt-3 text-[14.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  No tienes deudas archivadas
                </p>
                <p className="mt-1 max-w-[260px] text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                  Cuando archives una deuda desde su detalle, aparecerá aquí para
                  que puedas consultarla o restaurarla.
                </p>
              </div>
            ) : (
              <ul className="space-y-3" data-testid="archived-debts-list">
                {archivedDebts.map((debt) => {
                  const vesEquivalent = convertUsdToVes(debt.amountUsd, bcvRate);
                  const isRestoring = restoringId === debt.id;
                  return (
                    <li
                      key={debt.id}
                      data-testid={`archived-debt-card-${debt.id}`}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectDebt(debt)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectDebt(debt);
                          }
                        }}
                        aria-label={`Consultar deuda archivada de ${debt.customerName}`}
                        className={`w-full cursor-pointer rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-[#F8F9FA] px-3.5 py-2.5 text-left transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#19191F] dark:hover:bg-white/8`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <p className="truncate text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                              {debt.customerName}
                            </p>
                            <span className="inline-flex shrink-0 items-center rounded-lg bg-[#ECEEF2] px-2 py-0.5 text-[10.5px] font-medium text-[#4B5563] dark:bg-white/15 dark:text-[#D4D4D8]">
                              Archivada
                            </span>
                            {debt.status === 'overdue' && (
                              <span className="inline-flex shrink-0 items-center rounded-lg bg-[#F5A89E]/75 px-2 py-0.5 text-[10.5px] font-medium text-[#4E1614] dark:bg-[#5B2129] dark:text-[#FECACA]">
                                {formatOverdueBadgeLabel(debt.overdueDays)}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap text-right">
                            <span className="text-[17px] font-bold leading-none text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                              ${formatDebtAmount(debt.amountUsd)}
                            </span>
                            <span className="text-[11px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                              Ref. Bs. {formatVesAmount(vesEquivalent)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#E5E3EA] pt-2 dark:border-white/10">
                          <span className="flex items-center gap-1 text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">
                            <Calendar
                              className="h-3 w-3 shrink-0 opacity-80"
                              strokeWidth={1.8}
                            />
                            <span>
                              Fecha pago:{' '}
                              {formatAbbreviatedSpanishDate(
                                debt.dueDateLabel,
                                debt.dueDateRaw
                              )}
                            </span>
                          </span>

                          <button
                            type="button"
                            disabled={isRestoring}
                            onClick={(e) => void handleRestoreClick(e, debt)}
                            data-testid={`restore-debt-${debt.id}`}
                            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[#1C1C1C] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#18181B] transition-colors hover:bg-[#1C1C1C] hover:text-white disabled:opacity-50 dark:border-white/30 dark:bg-transparent dark:text-[#F4F4F5] dark:hover:bg-white dark:hover:text-[#18181B]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>
                              {isRestoring ? 'Restaurando...' : 'Restaurar'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
