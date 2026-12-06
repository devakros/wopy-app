import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import type { DebtItem } from '../types/wopy';
import { MAIN_CARD_BORDER_CLASS } from '../utils/cardStyles';
import {
  buildWhatsAppReminderUrl,
  convertUsdToVes,
  formatAbbreviatedSpanishDate,
  formatDebtAmount,
  formatOverdueBadgeLabel,
  formatVesAmount,
} from '../utils/debtLogic';

const ACTION_WIDTH = 104;

const WhatsAppGlyph: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.31 20.62C8.76 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM17.81 15.96C17.57 16.64 16.41 17.26 15.86 17.34C15.36 17.41 14.72 17.44 14.03 17.22C13.6 17.08 13.06 16.91 12.37 16.61C9.44 15.34 7.53 12.39 7.38 12.2C7.23 12 6.19 10.61 6.19 9.17C6.19 7.73 6.95 7.02 7.22 6.73C7.49 6.44 7.81 6.37 8 6.37C8.2 6.37 8.39 6.37 8.56 6.38C8.74 6.39 8.98 6.31 9.22 6.89C9.47 7.48 10.06 8.93 10.13 9.08C10.21 9.23 10.26 9.4 10.16 9.6C10.06 9.79 10.01 9.91 9.86 10.08C9.71 10.25 9.55 10.46 9.42 10.59C9.27 10.74 9.12 10.9 9.29 11.19C9.46 11.49 10.05 12.44 10.92 13.22C12.04 14.22 12.98 14.53 13.28 14.68C13.57 14.83 13.75 14.8 13.92 14.6C14.09 14.41 14.66 13.74 14.85 13.45C15.05 13.15 15.24 13.2 15.51 13.3C15.79 13.4 17.26 14.13 17.56 14.28C17.85 14.43 18.05 14.5 18.12 14.62C18.2 14.75 18.2 15.32 17.81 15.96Z" />
  </svg>
);

interface SwipeableDebtCardProps {
  debt: DebtItem;
  bcvRate: number;
  phoneDigits?: string;
  isOpen: boolean;
  onOpenChange: (debtId: string | null) => void;
  onSelect?: (debt: DebtItem) => void;
}

export const SwipeableDebtCard: React.FC<SwipeableDebtCardProps> = ({
  debt,
  bcvRate,
  phoneDigits,
  isOpen,
  onOpenChange,
  onSelect,
}) => {
  const [offsetX, setOffsetX] = useState(isOpen ? -ACTION_WIDTH : 0);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startOffset: number;
    currentOffset: number;
    lockedHorizontal: boolean;
    wasOpenAtDown: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startOffset: 0,
    currentOffset: isOpen ? -ACTION_WIDTH : 0,
    lockedHorizontal: false,
    wasOpenAtDown: false,
  });

  useEffect(() => {
    if (!dragRef.current.active) {
      const target = isOpen ? -ACTION_WIDTH : 0;
      dragRef.current.currentOffset = target;
      setOffsetX(target);
    }
  }, [isOpen]);

  const isOverdue = debt.status === 'overdue';
  const vesEquivalent = convertUsdToVes(debt.amountUsd, bcvRate);
  const whatsappUrl = buildWhatsAppReminderUrl(debt, bcvRate, phoneDigits);
  const abbreviatedDueDate = formatAbbreviatedSpanishDate(
    debt.dueDateLabel,
    debt.dueDateRaw
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const baseOffset = isOpen ? -ACTION_WIDTH : 0;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffset: baseOffset,
      currentOffset: baseOffset,
      lockedHorizontal: false,
      wasOpenAtDown: isOpen,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.lockedHorizontal) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        state.active = false;
        return;
      }
      if (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) {
        state.lockedHorizontal = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors
        }
      } else {
        return;
      }
    }

    const rawNext = state.startOffset + dx;
    const clamped = Math.max(-124, Math.min(10, rawNext));
    state.currentOffset = clamped;
    setOffsetX(clamped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const wasHorizontal = state.lockedHorizontal;
    const finalOffset = state.currentOffset;
    const wasOpenAtDown = state.wasOpenAtDown;

    state.active = false;
    state.pointerId = null;
    state.lockedHorizontal = false;
    setIsDragging(false);

    if (wasHorizontal) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore pointer release errors
      }

      const shouldOpen =
        finalOffset <= -48 || (dx < -24 && state.startOffset === 0);
      const settled = shouldOpen ? -ACTION_WIDTH : 0;
      state.currentOffset = settled;
      setOffsetX(settled);
      onOpenChange(shouldOpen ? debt.id : null);
    } else if (wasOpenAtDown) {
      state.currentOffset = 0;
      setOffsetX(0);
      onOpenChange(null);
    } else if (Math.abs(dx) < 6 && Math.abs(dy) < 8) {
      onSelect?.(debt);
    }
  };

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(debt);
    }
  };

  const isRevealed = isOpen || offsetX <= -36;

  return (
    <li
      data-testid={`debt-card-${debt.id}`}
      data-status={debt.status}
      data-swiped={isOpen ? 'true' : 'false'}
      className="relative overflow-hidden rounded-2xl"
    >
      {/* Revealed Emerald WhatsApp Action Behind Card */}
      <div
        className={`absolute inset-y-0 right-0 flex w-[124px] items-stretch justify-end bg-[#10B981] transition-opacity duration-150 ${
          offsetX < -2 ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOpenChange(null)}
          aria-label={`Enviar recordatorio por WhatsApp a ${debt.customerName}`}
          aria-hidden={!isRevealed}
          tabIndex={isRevealed ? 0 : -1}
          data-testid={`whatsapp-action-${debt.id}`}
          className={`flex w-[104px] flex-col items-center justify-center gap-1 rounded-r-2xl bg-[#10B981] px-3 text-white transition-colors hover:bg-[#059669] active:bg-[#047857] focus-visible:outline-2 focus-visible:outline-white ${
            isRevealed ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <WhatsAppGlyph className="h-4 w-4" />
          <span className="text-[11px] font-semibold tracking-tight">
            WhatsApp
          </span>
        </a>
      </div>

      {/* Swipeable Foreground Card */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`Ver detalle de deuda de ${debt.customerName}`}
        onKeyDown={handleCardKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          touchAction: 'pan-y',
        }}
        data-testid={`debt-card-surface-${debt.id}`}
        className={`relative z-10 w-full cursor-pointer select-none rounded-2xl ${MAIN_CARD_BORDER_CLASS} px-3 py-2 focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
          isDragging ? '' : 'transition-transform duration-200 ease-out'
        } ${
          isOverdue
            ? 'bg-[#FFF5F5] hover:bg-[#FEECEC] dark:bg-[#2A1619]'
            : 'bg-white hover:bg-[#FAF9FC] dark:bg-[#19191F] dark:hover:bg-white/6'
        }`}
      >
        {/* Row 1: Customer Name (left) + USD & Ref. Bs. inline (right) */}
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[15px] font-semibold leading-snug text-[#18181B] dark:text-[#F4F4F5]">
            {debt.customerName}
          </span>
          <div className="flex shrink-0 items-baseline gap-1.5 whitespace-nowrap text-right">
            <span className="text-[16.5px] font-bold leading-none tracking-tight text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
              ${formatDebtAmount(debt.amountUsd)}
            </span>
            <span
              data-testid={`debt-ves-${debt.id}`}
              className={`text-[10.5px] font-medium tabular-nums ${
                isOverdue
                  ? 'text-[#71717A] dark:text-[#C7B8BC]'
                  : 'text-[#71717A] dark:text-[#A1A1AA]'
              }`}
            >
              Ref. Bs. {formatVesAmount(vesEquivalent)}
            </span>
          </div>
        </div>

        {/* Row 2: Discrete Bottom-Left Calendar + Abbreviated Date & Compact Overdue Badge */}
        <div className="mt-1 flex items-center justify-between gap-2">
          <div
            data-testid={`debt-due-date-${debt.id}`}
            className={`flex min-w-0 items-center gap-1 text-[11px] leading-tight ${
              isOverdue
                ? 'text-[#71717A] dark:text-[#C7B8BC]'
                : 'text-[#71717A] dark:text-[#A1A1AA]'
            }`}
          >
            <Calendar className="h-3 w-3 shrink-0 opacity-80" strokeWidth={1.8} />
            <span className="truncate">Fecha pago: {abbreviatedDueDate}</span>
          </div>

          {isOverdue && (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[#F5A89E] px-2 py-0.5 text-[10px] font-semibold leading-tight text-[#3B1714] dark:bg-[#B8574E] dark:text-white">
              {formatOverdueBadgeLabel(debt.overdueDays)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
};
