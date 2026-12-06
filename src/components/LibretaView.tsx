import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Menu, MoreVertical, Plus, Search } from 'lucide-react';
import type { Customer, DebtItem, ProductItem } from '../types/wopy';
import {
  HEADER_ICON_BUTTON_CLASS,
  MAIN_CARD_BORDER_CLASS,
} from '../utils/cardStyles';
import {
  BCV_API_URL,
  type CreateDebtInput,
  type DebtFilterTab,
  calculateDebtStats,
  convertUsdToVes,
  filterDebts,
  findCustomerPhoneDigits,
  formatDebtAmount,
  formatDebtCountLabel,
  formatVesAmount,
  parseBcvApiResponse,
} from '../utils/debtLogic';
import { loadCachedBcvRate, saveCachedBcvRate } from '../utils/storage';
import { ArchivedDebtsModal } from './ArchivedDebtsModal';
import { DebtDetailModal } from './DebtDetailModal';
import {
  RegisterDebtSheet,
  type RegisterDebtSheetMode,
} from './RegisterDebtSheet';
import { SwipeableDebtCard } from './SwipeableDebtCard';

interface LibretaViewProps {
  debts: DebtItem[];
  archivedDebts?: DebtItem[];
  customers: Customer[];
  products: ProductItem[];
  onAddDebt: (input: CreateDebtInput) => Promise<void> | void;
  onAddMoreToDebt?: (
    debtId: string,
    clientId: string | undefined,
    input: CreateDebtInput
  ) => Promise<void>;
  onUpdateDebt?: (
    debtId: string,
    clientId: string | undefined,
    input: CreateDebtInput
  ) => Promise<void>;
  onRegisterPayment?: (debt: DebtItem, amountUsd: number) => Promise<void>;
  onArchiveDebt?: (debtId: string) => Promise<void>;
  onRestoreDebt?: (debtId: string) => Promise<void>;
  onDeleteDebt?: (debtId: string) => Promise<void>;
  onOpenMenu: () => void;
}

export const LibretaView: React.FC<LibretaViewProps> = ({
  debts,
  archivedDebts = [],
  customers,
  products,
  onAddDebt,
  onAddMoreToDebt,
  onUpdateDebt,
  onRegisterPayment,
  onArchiveDebt,
  onRestoreDebt,
  onDeleteDebt,
  onOpenMenu,
}) => {
  const [statusFilter, setStatusFilter] = useState<DebtFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [bcvRate, setBcvRate] = useState<number>(() => loadCachedBcvRate());
  const [swipedDebtId, setSwipedDebtId] = useState<string | null>(null);

  const [isOptionsMenuOpen, setIsOptionsMenuOpen] = useState(false);
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [selectedDebtId, setSelectedDebtId] = useState<string | null>(null);

  const [sheetState, setSheetState] = useState<{
    isOpen: boolean;
    mode: RegisterDebtSheetMode;
    debt: DebtItem | null;
  }>({
    isOpen: false,
    mode: 'create',
    debt: null,
  });

  const optionsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchOfficialRate = async () => {
      try {
        const res = await fetch(BCV_API_URL, { signal: controller.signal });
        if (!res.ok) return;
        const json: unknown = await res.json();
        const parsedRate = parseBcvApiResponse(json);
        if (parsedRate !== null) {
          setBcvRate(parsedRate);
          saveCachedBcvRate(parsedRate);
        }
      } catch {
        // Keep cached/fallback BCV rate silently when offline or aborted
      }
    };

    void fetchOfficialRate();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isOptionsMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        optionsMenuRef.current &&
        !optionsMenuRef.current.contains(event.target as Node)
      ) {
        setIsOptionsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOptionsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOptionsMenuOpen]);

  const stats = useMemo(() => calculateDebtStats(debts), [debts]);
  const totalDebtVes = useMemo(
    () => convertUsdToVes(stats.totalAmountUsd, bcvRate),
    [stats.totalAmountUsd, bcvRate]
  );

  const filteredDebts = useMemo(
    () => filterDebts(debts, { statusFilter, query: searchQuery }),
    [debts, statusFilter, searchQuery]
  );

  const selectedDebt = useMemo(() => {
    if (!selectedDebtId) return null;
    return (
      debts.find((d) => d.id === selectedDebtId) ??
      archivedDebts.find((d) => d.id === selectedDebtId) ??
      null
    );
  }, [selectedDebtId, debts, archivedDebts]);

  const handleSaveSheet = async (input: CreateDebtInput) => {
    if (sheetState.mode === 'add_more' && sheetState.debt && onAddMoreToDebt) {
      await onAddMoreToDebt(sheetState.debt.id, sheetState.debt.clientId, input);
    } else if (sheetState.mode === 'edit' && sheetState.debt && onUpdateDebt) {
      await onUpdateDebt(sheetState.debt.id, sheetState.debt.clientId, input);
    } else {
      await onAddDebt(input);
    }
    setSheetState({ isOpen: false, mode: 'create', debt: null });
  };

  return (
    <div
      data-testid="view-libreta"
      className="relative flex h-full w-full flex-col bg-white text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Minimalist Top Header: ☰ Left, "Libreta" Centered, ⋮ Menu Right */}
      <header className="sticky top-0 z-20 shrink-0 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm dark:bg-[#111115]/95">
        <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Abrir menú"
            data-testid="libreta-menu-button"
            className={HEADER_ICON_BUTTON_CLASS}
          >
            <Menu className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>

          <h1 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[18px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Libreta
          </h1>

          <div ref={optionsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsOptionsMenuOpen((prev) => !prev)}
              aria-label="Opciones de Libreta"
              aria-expanded={isOptionsMenuOpen}
              aria-haspopup="menu"
              data-testid="libreta-options-button"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <MoreVertical className="h-[20px] w-[20px]" strokeWidth={2} />
            </button>

            {isOptionsMenuOpen && (
              <div
                role="menu"
                aria-label="Opciones de Libreta"
                data-testid="libreta-options-menu"
                className="absolute right-0 top-12 z-30 w-60 rounded-2xl border border-[#E5E3EA] bg-white p-2 shadow-xl dark:border-white/15 dark:bg-[#22222A]"
              >
                {/* 1. Tasa BCV del día */}
                <div
                  data-testid="bcv-rate-menu-card"
                  className="rounded-xl bg-[#F8F9FA] px-3 py-2.5 dark:bg-white/6"
                >
                  <p className="text-[11.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    Tasa BCV del día
                  </p>
                  <p
                    data-testid="bcv-rate-menu-value"
                    className="mt-0.5 text-[15px] font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                  >
                    Bs. {formatVesAmount(bcvRate)}
                  </p>
                </div>

                {/* 2. Deudas archivadas */}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsOptionsMenuOpen(false);
                    setIsArchivedModalOpen(true);
                  }}
                  data-testid="open-archived-debts-button"
                  className="mt-1.5 flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    <Archive
                      className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]"
                      strokeWidth={1.9}
                    />
                    <span>Deudas archivadas</span>
                  </span>
                  {archivedDebts.length > 0 && (
                    <span
                      data-testid="archived-debts-count-pill"
                      className="rounded-lg bg-[#ECEEF2] px-2 py-0.5 text-[11.5px] font-semibold text-[#4B5563] tabular-nums dark:bg-white/15 dark:text-[#D4D4D8]"
                    >
                      {archivedDebts.length}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-2 pb-28 sm:px-6">
        <div className="mx-auto w-full max-w-2xl">
          {/* KPI Grid */}
          <section
            aria-label="Resumen de deudas"
            className="grid grid-cols-2 gap-3"
          >
            <div
              data-testid="kpi-total-debt"
              className={`rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-4 py-3.5 dark:bg-[#19191F]`}
            >
              <p className="text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Total de deuda
              </p>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  data-testid="kpi-total-debt-value"
                  className="text-[28px] font-bold leading-none tracking-tight text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  {formatDebtAmount(stats.totalAmountUsd)}
                </span>
                <span className="text-[12px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  USD
                </span>
              </div>
              <p
                data-testid="kpi-total-debt-ves"
                className="mt-1 text-[11.5px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]"
              >
                ≈ Bs. {formatVesAmount(totalDebtVes)}
              </p>
            </div>

            <div
              data-testid="kpi-overdue-count"
              className={`rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-4 py-3.5 dark:bg-[#19191F]`}
            >
              <p className="text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Atrasados
              </p>
              <div className="mt-1.5">
                <span
                  data-testid="kpi-overdue-count-value"
                  className="text-[28px] font-bold leading-none tracking-tight text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                >
                  {stats.overdueCount}
                </span>
              </div>
            </div>
          </section>

          {/* Segmented Filter Tabs + Quick Search */}
          <div className="mt-4 space-y-3">
            <div
              role="tablist"
              aria-label="Filtrar deudores por estado"
              className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F3F2F6] p-1 dark:bg-white/8"
            >
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'all'}
                data-testid="filter-tab-all"
                onClick={() => {
                  setStatusFilter('all');
                  setSwipedDebtId(null);
                }}
                className={`rounded-xl py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                  statusFilter === 'all'
                    ? 'bg-[#1C1C1C] text-white shadow-xs dark:bg-[#F4F4F5] dark:text-[#18181B]'
                    : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'overdue'}
                data-testid="filter-tab-overdue"
                onClick={() => {
                  setStatusFilter('overdue');
                  setSwipedDebtId(null);
                }}
                className={`rounded-xl py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                  statusFilter === 'overdue'
                    ? 'bg-[#1C1C1C] text-white shadow-xs dark:bg-[#F4F4F5] dark:text-[#18181B]'
                    : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                En mora
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#9A96A3] dark:text-[#71717A]"
                strokeWidth={1.85}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Búsqueda rápida"
                aria-label="Búsqueda rápida"
                data-testid="libreta-search-input"
                className="w-full rounded-2xl border border-[#DFDCE6] bg-white py-3 pl-11 pr-4 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:placeholder:text-[#71717A] dark:focus:border-white/60 dark:focus:ring-white/12"
              />
            </div>
          </div>

          {/* Debtors Section */}
          <section className="mt-5" aria-label="Listado de deudores">
            <p
              data-testid="libreta-debtors-count"
              className="mb-3 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]"
            >
              {formatDebtCountLabel(filteredDebts.length)}
            </p>

            {filteredDebts.length === 0 ? (
              <div
                data-testid="libreta-empty-state"
                className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-8 text-center dark:border-white/15"
              >
                <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {debts.length === 0
                    ? 'Aún no tienes deudas registradas.'
                    : statusFilter === 'overdue' && !searchQuery.trim()
                      ? 'No tienes clientes en mora.'
                      : 'No se encontraron deudores con ese criterio.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5" data-testid="libreta-debtors-list">
                {filteredDebts.map((debt) => (
                  <SwipeableDebtCard
                    key={debt.id}
                    debt={debt}
                    bcvRate={bcvRate}
                    phoneDigits={findCustomerPhoneDigits(
                      customers,
                      debt.customerName,
                      debt.clientId
                    )}
                    isOpen={swipedDebtId === debt.id}
                    onOpenChange={setSwipedDebtId}
                    onSelect={(clickedDebt) => {
                      setSwipedDebtId(null);
                      setSelectedDebtId(clickedDebt.id);
                    }}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      {/* Fixed Bottom CTA Button (#1C1C1C) */}
      <div className="pointer-events-none sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 dark:from-[#111115] dark:via-[#111115]/95">
        <div className="mx-auto w-full max-w-2xl">
          <button
            type="button"
            onClick={() =>
              setSheetState({ isOpen: true, mode: 'create', debt: null })
            }
            data-testid="register-debt-button"
            className="pointer-events-auto flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1C1C] px-5 py-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
          >
            <span>Registrar nueva deuda</span>
            <Plus className="h-5 w-5 shrink-0" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Archived Debts Modal */}
      <ArchivedDebtsModal
        isOpen={isArchivedModalOpen}
        archivedDebts={archivedDebts}
        bcvRate={bcvRate}
        onClose={() => setIsArchivedModalOpen(false)}
        onSelectDebt={(debt) => setSelectedDebtId(debt.id)}
        onRestoreDebt={async (debt) => {
          if (onRestoreDebt) {
            await onRestoreDebt(debt.id);
          }
        }}
      />

      {/* Debt Detail Modal */}
      <DebtDetailModal
        debt={selectedDebt}
        bcvRate={bcvRate}
        phoneDigits={
          selectedDebt
            ? findCustomerPhoneDigits(
                customers,
                selectedDebt.customerName,
                selectedDebt.clientId
              )
            : undefined
        }
        onClose={() => setSelectedDebtId(null)}
        onRegisterPayment={async (debt, amountUsd) => {
          if (onRegisterPayment) {
            await onRegisterPayment(debt, amountUsd);
          }
        }}
        onAddMore={(debt) => {
          setSelectedDebtId(null);
          setSheetState({ isOpen: true, mode: 'add_more', debt });
        }}
        onEdit={(debt) => {
          setSelectedDebtId(null);
          setSheetState({ isOpen: true, mode: 'edit', debt });
        }}
        onArchive={async (debt) => {
          if (onArchiveDebt) {
            await onArchiveDebt(debt.id);
            setSelectedDebtId(null);
          }
        }}
        onRestore={async (debt) => {
          if (onRestoreDebt) {
            await onRestoreDebt(debt.id);
            setSelectedDebtId(null);
          }
        }}
        onDelete={async (debt) => {
          if (onDeleteDebt) {
            await onDeleteDebt(debt.id);
            setSelectedDebtId(null);
          }
        }}
      />

      {/* Register / Add More / Edit Debt Full-Screen Sheet */}
      <RegisterDebtSheet
        isOpen={sheetState.isOpen}
        bcvRate={bcvRate}
        customers={customers}
        debts={debts}
        products={products}
        mode={sheetState.mode}
        lockedCustomer={sheetState.mode !== 'create'}
        initialDebt={sheetState.debt}
        onClose={() =>
          setSheetState({ isOpen: false, mode: 'create', debt: null })
        }
        onSave={handleSaveSheet}
      />
    </div>
  );
};
