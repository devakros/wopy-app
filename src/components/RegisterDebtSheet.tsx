import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Plus, Trash2, X } from 'lucide-react';
import type { Customer, DebtItem, DebtLineItem, ProductItem } from '../types/wopy';
import {
  type CreateDebtInput,
  buildCustomerDirectory,
  calculatePricedRowsTotal,
  convertUsdToVes,
  filterCustomerSuggestions,
  filterInventorySuggestions,
  formatDebtAmount,
  formatVesAmount,
  getCustomerReputation,
  getInventoryCatalog,
  parseEditablePriceInput,
} from '../utils/debtLogic';
import { resolveCategoryIconKind } from '../utils/inventoryLogic';
import { CategoryIcon } from './CategoryIcon';

interface ArticleDraftRow {
  id: string;
  productId?: string;
  name: string;
  selectedName: string | null;
  priceUsd?: number;
  priceInput: string;
  quantity: string;
}

export type RegisterDebtSheetMode = 'create' | 'add_more' | 'edit';

interface RegisterDebtSheetProps {
  isOpen: boolean;
  bcvRate: number;
  customers: Customer[];
  debts: DebtItem[];
  products: ProductItem[];
  mode?: RegisterDebtSheetMode;
  lockedCustomer?: boolean;
  initialDebt?: DebtItem | null;
  initialCustomerName?: string;
  onClose: () => void;
  onSave: (input: CreateDebtInput) => Promise<void> | void;
}

function createEmptyRow(index: number): ArticleDraftRow {
  return {
    id: `row_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 5)}`,
    productId: undefined,
    name: '',
    selectedName: null,
    priceUsd: undefined,
    priceInput: '',
    quantity: '1',
  };
}

export const RegisterDebtSheet: React.FC<RegisterDebtSheetProps> = ({
  isOpen,
  bcvRate,
  customers,
  debts,
  products,
  mode = 'create',
  lockedCustomer = false,
  initialDebt = null,
  initialCustomerName,
  onClose,
  onSave,
}) => {
  const [isRendered, setIsRendered] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);

  const [customerInput, setCustomerInput] = useState('');
  const [selectedCustomerName, setSelectedCustomerName] = useState<string | null>(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const [articleRows, setArticleRows] = useState<ArticleDraftRow[]>(() => [
    createEmptyRow(0),
  ]);
  const [activeArticleRowId, setActiveArticleRowId] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState('');
  const [dueDateInput, setDueDateInput] = useState('');
  const [isDateFocused, setIsDateFocused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const customerInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  const isCustomerLocked =
    lockedCustomer || mode === 'add_more' || mode === 'edit';

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      const prefilledCustomer =
        initialDebt?.customerName?.trim() || initialCustomerName?.trim() || '';
      setCustomerInput(prefilledCustomer);
      setSelectedCustomerName(prefilledCustomer ? prefilledCustomer : null);
      setShowCustomerDropdown(false);

      if (mode === 'edit' && initialDebt) {
        const prefilledRows: ArticleDraftRow[] =
          initialDebt.items && initialDebt.items.length > 0
            ? initialDebt.items.map((item, idx) => ({
                id: `edit_row_${idx}_${Date.now().toString(36)}`,
                productId: item.productId,
                name: item.name,
                selectedName: item.name,
                priceUsd: item.priceUsd,
                priceInput:
                  typeof item.priceUsd === 'number' &&
                  Number.isFinite(item.priceUsd) &&
                  item.priceUsd > 0
                    ? String(item.priceUsd)
                    : '',
                quantity: String(Math.max(1, item.quantity || 1)),
              }))
            : [createEmptyRow(0)];
        setArticleRows(prefilledRows);
        setAmountInput(
          initialDebt.amountUsd > 0 ? String(initialDebt.amountUsd) : ''
        );
        setDueDateInput(initialDebt.dueDateRaw ?? '');
      } else if (mode === 'add_more' && initialDebt) {
        setArticleRows([createEmptyRow(0)]);
        setAmountInput('');
        setDueDateInput(initialDebt.dueDateRaw ?? '');
      } else {
        setArticleRows([createEmptyRow(0)]);
        setAmountInput('');
        setDueDateInput('');
      }

      setActiveArticleRowId(null);
      setIsDateFocused(false);
      setIsSaving(false);
      setIsRendered(true);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    }

    setIsVisible(false);
    closeTimerRef.current = window.setTimeout(() => {
      setIsRendered(false);
    }, 260);

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, [isOpen, initialCustomerName, initialDebt, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const customerDirectory = useMemo(
    () => buildCustomerDirectory(customers, debts),
    [customers, debts]
  );

  const customerSuggestions = useMemo(() => {
    if (selectedCustomerName || !customerInput.trim()) return [];
    return filterCustomerSuggestions(customerDirectory, customerInput).slice(0, 6);
  }, [customerDirectory, customerInput, selectedCustomerName]);

  const activeCustomerName = selectedCustomerName ?? customerInput.trim();

  const reputation = useMemo(
    () => getCustomerReputation(activeCustomerName, debts, customers),
    [activeCustomerName, debts, customers]
  );

  const inventoryCatalog = useMemo(
    () => getInventoryCatalog(products, false),
    [products]
  );

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(',', '.').trim();
    if (!cleaned) return 0;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }, [amountInput]);

  const vesPreview = useMemo(
    () => convertUsdToVes(parsedAmount, bcvRate),
    [parsedAmount, bcvRate]
  );

  const canSave = activeCustomerName.length > 0 && parsedAmount > 0 && !isSaving;

  const syncAmountFromRows = (rows: ArticleDraftRow[]) => {
    const hasPricedSelection = rows.some(
      (r) => typeof r.priceUsd === 'number' && r.priceUsd > 0
    );
    if (!hasPricedSelection) {
      setAmountInput('');
      return;
    }
    const total = calculatePricedRowsTotal(
      rows.map((r) => ({
        priceUsd: r.priceUsd,
        quantity: Number(r.quantity) || 1,
      }))
    );
    setAmountInput(total > 0 ? String(total) : '');
  };

  const handleSelectCustomer = (name: string) => {
    setSelectedCustomerName(name);
    setCustomerInput(name);
    setShowCustomerDropdown(false);
  };

  const handleClearCustomerChip = () => {
    setSelectedCustomerName(null);
    setCustomerInput('');
    setShowCustomerDropdown(false);
    window.requestAnimationFrame(() => {
      customerInputRef.current?.focus();
    });
  };

  const handleAddArticleRow = () => {
    setArticleRows((prev) => [...prev, createEmptyRow(prev.length)]);
  };

  const handleUpdateArticleText = (rowId: string, value: string) => {
    setArticleRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              productId: undefined,
              name: value,
              selectedName: null,
            }
          : row
      )
    );
    setActiveArticleRowId(rowId);
  };

  const handleSelectInventoryItem = (
    rowId: string,
    item: { id: string; name: string; priceUsd: number }
  ) => {
    const nextRows = articleRows.map((row) =>
      row.id === rowId
        ? {
            ...row,
            productId: item.id,
            name: item.name,
            selectedName: item.name,
            priceUsd: item.priceUsd,
            priceInput:
              Number.isFinite(item.priceUsd) && item.priceUsd > 0
                ? String(item.priceUsd)
                : '',
          }
        : row
    );
    setArticleRows(nextRows);
    setActiveArticleRowId(null);
    syncAmountFromRows(nextRows);
  };

  const handleClearArticleChip = (rowId: string) => {
    const nextRows = articleRows.map((row) =>
      row.id === rowId
        ? {
            ...row,
            productId: undefined,
            name: '',
            selectedName: null,
            priceUsd: undefined,
            priceInput: '',
          }
        : row
    );
    setArticleRows(nextRows);
    syncAmountFromRows(nextRows);
  };

  const handleUpdateArticlePrice = (rowId: string, priceValue: string) => {
    const parsedPrice = parseEditablePriceInput(priceValue);
    const nextRows = articleRows.map((row) =>
      row.id === rowId
        ? {
            ...row,
            priceInput: priceValue,
            priceUsd: parsedPrice,
          }
        : row
    );
    setArticleRows(nextRows);
    syncAmountFromRows(nextRows);
  };

  const handleUpdateArticleQuantity = (
    rowId: string,
    quantityValue: string,
    clampOnBlur = false
  ) => {
    const normalizedQty = clampOnBlur
      ? String(Math.max(1, Math.round(Number(quantityValue) || 1)))
      : quantityValue;

    const nextRows = articleRows.map((row) =>
      row.id === rowId ? { ...row, quantity: normalizedQty } : row
    );
    setArticleRows(nextRows);

    const hasAnyPrice = nextRows.some(
      (r) => typeof r.priceUsd === 'number' && r.priceUsd > 0
    );
    if (hasAnyPrice && (clampOnBlur || Number(normalizedQty) >= 1)) {
      syncAmountFromRows(nextRows);
    }
  };

  const handleRemoveArticleRow = (rowId: string) => {
    if (articleRows.length <= 1) return;
    const nextRows = articleRows.filter((row) => row.id !== rowId);
    setArticleRows(nextRows);
    syncAmountFromRows(nextRows);
  };

  const handleFormBlurCapture = () => {
    window.requestAnimationFrame(() => {
      const active = document.activeElement;
      const stillInsideInput =
        formRef.current &&
        active &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') &&
        formRef.current.contains(active);
      if (!stillInsideInput) {
        setShowCustomerDropdown(false);
        setActiveArticleRowId(null);
      }
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;

    const items: DebtLineItem[] = articleRows
      .map((row) => ({
        productId: row.productId,
        name: (row.selectedName ?? row.name).trim(),
        quantity: Math.max(1, Math.round(Number(row.quantity) || 1)),
        priceUsd: row.priceUsd ?? parseEditablePriceInput(row.priceInput),
      }))
      .filter((item) => item.name.length > 0);

    setIsSaving(true);
    try {
      await onSave({
        customerName: activeCustomerName,
        amountUsd: parsedAmount,
        dueDateInput: dueDateInput.trim() || undefined,
        items: items.length > 0 ? items : undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    input.focus();
    try {
      (input as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      // Fallback when showPicker isn't supported
    }
  };

  if (!isRendered) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-debt-sheet-title"
      data-testid="register-debt-sheet"
    >
      {/* Full-Screen Modal Container (h-full w-full rounded-none) */}
      <div
        data-testid="register-debt-container"
        className={`relative z-10 flex h-full w-full flex-col rounded-none bg-white pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] dark:bg-[#19191F] ${
          isVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Modal Header: ✕ left, Title centered */}
        <header className="shrink-0">
          <div className="relative mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-3 sm:px-5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              data-testid="close-register-debt-button"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>

            <h2
              id="register-debt-sheet-title"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
            >
              Registrar deuda
            </h2>

            <div className="h-10 w-10" aria-hidden="true" />
          </div>
        </header>

        {/* Form Body + Fixed Bottom Action Bar */}
        <form
          ref={formRef}
          id="register-debt-form"
          onSubmit={handleSubmit}
          onBlurCapture={handleFormBlurCapture}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
            <div className="mx-auto w-full max-w-2xl space-y-4">
              {/* Field 1: ¿A quién le fías? with Autocomplete, Removable Chip & Reputation Badge */}
              <div className="relative">
                <label
                  htmlFor="debt-customer-name"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  ¿A quién le fías?
                </label>

                {selectedCustomerName ? (
                  <div
                    data-testid="selected-customer-chip-box"
                    className={`flex min-h-[48px] w-full items-center rounded-2xl border px-3 py-2 ${
                      isCustomerLocked
                        ? 'border-[#DFDCE6] bg-[#F8F7FA] dark:border-white/15 dark:bg-white/5'
                        : 'border-[#71717A]/70 bg-white dark:border-white/25 dark:bg-white/5'
                    }`}
                  >
                    <span
                      data-testid={
                        isCustomerLocked
                          ? 'locked-customer-chip'
                          : 'selected-customer-chip'
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-[#EFEFEF] py-1 pl-2.5 pr-2.5 text-[14px] font-medium text-[#18181B] dark:bg-white/15 dark:text-[#F4F4F5]"
                    >
                      <span>{selectedCustomerName}</span>
                      {!isCustomerLocked && (
                        <button
                          type="button"
                          onClick={handleClearCustomerChip}
                          aria-label={`Quitar a ${selectedCustomerName}`}
                          data-testid="remove-customer-chip"
                          className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1C1C1C] text-white transition-opacity hover:opacity-80 dark:bg-[#F4F4F5] dark:text-[#18181B]"
                        >
                          <X className="h-2.5 w-2.5" strokeWidth={3} />
                        </button>
                      )}
                    </span>
                  </div>
                ) : (
                  <input
                    ref={customerInputRef}
                    id="debt-customer-name"
                    type="text"
                    autoComplete="off"
                    value={customerInput}
                    onFocus={() => {
                      setShowCustomerDropdown(true);
                      setActiveArticleRowId(null);
                    }}
                    onChange={(e) => {
                      setCustomerInput(e.target.value);
                      setShowCustomerDropdown(true);
                    }}
                    placeholder="Ej: María"
                    className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                  />
                )}

                {/* Floating Customer Suggestions */}
                {showCustomerDropdown && customerSuggestions.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Sugerencias de clientes"
                    data-testid="customer-autocomplete-list"
                    className="absolute left-0 right-0 top-[76px] z-30 max-h-44 overflow-y-auto rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-lg dark:border-white/15 dark:bg-[#22222A]"
                  >
                    {customerSuggestions.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelectCustomer(entry.name)}
                          data-testid={`customer-suggestion-${entry.id}`}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[14px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                        >
                          <span>{entry.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Conditional Reputation Badge */}
                {reputation && (
                  <div className="mt-2">
                    <span
                      data-testid="customer-reputation-badge"
                      className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[12px] font-medium ${
                        reputation.tone === 'pink'
                          ? 'bg-[#FEE2E2] text-[#7F1D1D] dark:bg-[#5B2129] dark:text-[#FECACA]'
                          : 'bg-[#DCFCE7] text-[#14532D] dark:bg-[#194028] dark:text-[#BBF7D0]'
                      }`}
                    >
                      {reputation.label}
                    </span>
                  </div>
                )}
              </div>

              {/* Field 2: Dynamic Article Rows with Inventory Autocomplete & Compact w-14 "Total" */}
              <div className="space-y-3">
                <div className="space-y-2.5" data-testid="debt-articles-list">
                  {articleRows.map((row, index) => {
                    const rowMatches =
                      activeArticleRowId === row.id &&
                      !row.selectedName &&
                      row.name.trim().length > 0
                        ? filterInventorySuggestions(inventoryCatalog, row.name).slice(
                            0,
                            20
                          )
                        : [];

                    return (
                      <div
                        key={row.id}
                        data-testid={`debt-article-row-${index}`}
                        className="relative flex items-end gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          {index === 0 && (
                            <label
                              htmlFor={`debt-article-name-${index}`}
                              className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                            >
                              ¿Qué artículo se lleva?
                            </label>
                          )}

                          {row.selectedName ? (
                            <div
                              data-testid={`selected-article-chip-box-${index}`}
                              className="flex min-h-[48px] w-full items-center rounded-2xl border border-[#71717A]/70 bg-white px-3 py-2 dark:border-white/25 dark:bg-white/5"
                            >
                              <span
                                data-testid={`selected-article-chip-${index}`}
                                className="inline-flex max-w-full items-center gap-2 rounded-lg bg-[#EFEFEF] py-1 pl-2.5 pr-2 text-[14px] font-medium text-[#18181B] dark:bg-white/15 dark:text-[#F4F4F5]"
                              >
                                <span className="truncate">{row.selectedName}</span>
                                <button
                                  type="button"
                                  onClick={() => handleClearArticleChip(row.id)}
                                  aria-label={`Quitar ${row.selectedName}`}
                                  data-testid={`remove-article-chip-${index}`}
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1C1C1C] text-white transition-opacity hover:opacity-80 dark:bg-[#F4F4F5] dark:text-[#18181B]"
                                >
                                  <X className="h-2.5 w-2.5" strokeWidth={3} />
                                </button>
                              </span>
                            </div>
                          ) : (
                            <input
                              id={`debt-article-name-${index}`}
                              type="text"
                              autoComplete="off"
                              value={row.name}
                              onFocus={() => setActiveArticleRowId(row.id)}
                              onChange={(e) =>
                                handleUpdateArticleText(row.id, e.target.value)
                              }
                              placeholder="Ej: Un pantalón o encargo"
                              aria-label={
                                index === 0 ? undefined : `Artículo ${index + 1}`
                              }
                              className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                            />
                          )}
                        </div>

                        {rowMatches.length > 0 && (
                          <ul
                            role="listbox"
                            aria-label="Productos del inventario"
                            data-testid={`article-autocomplete-list-${index}`}
                            className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-xl sm:max-h-80 dark:border-white/15 dark:bg-[#22222A]"
                          >
                            {rowMatches.map((prod) => (
                              <li key={prod.id}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() =>
                                    handleSelectInventoryItem(row.id, {
                                      id: prod.id,
                                      name: prod.name,
                                      priceUsd: prod.priceUsd,
                                    })
                                  }
                                  data-testid={`article-suggestion-${prod.id}`}
                                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-[#F3F2F6] dark:hover:bg-white/10"
                                >
                                  <div className="flex min-w-0 flex-1 items-center gap-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 text-[#52525B] dark:bg-white/10 dark:text-[#A1A1AA]">
                                      {prod.imageUrl ? (
                                        <img
                                          src={prod.imageUrl}
                                          alt={prod.name}
                                          referrerPolicy="no-referrer"
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <CategoryIcon
                                          kind={
                                            prod.iconKey ??
                                            resolveCategoryIconKind(
                                              prod.category,
                                              prod.name
                                            )
                                          }
                                          className="h-4 w-4"
                                        />
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <span className="block break-words font-medium leading-snug text-[#18181B] dark:text-[#F4F4F5]">
                                        {prod.name}
                                      </span>
                                      {typeof prod.stock === 'number' && (
                                        <span className="mt-0.5 block text-[11.5px] text-[#71717A] dark:text-[#A1A1AA]">
                                          {prod.stock === 0
                                            ? 'Agotado'
                                            : `Disponible ${prod.stock}`}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-[14px] font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                                    ${formatDebtAmount(prod.priceUsd)}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="w-[82px] shrink-0">
                          {index === 0 && (
                            <label
                              htmlFor={`debt-article-price-${index}`}
                              className="mb-1.5 block text-center text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                            >
                              Precio
                            </label>
                          )}
                          <div className="relative flex h-[48px] items-center rounded-2xl border border-[#71717A]/70 bg-white transition-all focus-within:border-[#1C1C1C]/80 focus-within:ring-4 focus-within:ring-[#EAE7F2] dark:border-white/40 dark:bg-white/5 dark:focus-within:border-white/60 dark:focus-within:ring-white/12">
                            <span className="pointer-events-none pl-2.5 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                              $
                            </span>
                            <input
                              id={`debt-article-price-${index}`}
                              data-testid={`debt-article-price-${index}`}
                              type="number"
                              min="0"
                              step="any"
                              inputMode="decimal"
                              value={row.priceInput}
                              onFocus={() => setActiveArticleRowId(null)}
                              onChange={(e) =>
                                handleUpdateArticlePrice(row.id, e.target.value)
                              }
                              placeholder="0"
                              aria-label={
                                index === 0 ? undefined : `Precio artículo ${index + 1}`
                              }
                              className="h-full w-full min-w-0 appearance-none bg-transparent pl-1 pr-2 text-right text-[15px] font-medium text-[#18181B] tabular-nums placeholder:text-[#9A96A3] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:text-[#F4F4F5]"
                            />
                          </div>
                        </div>

                        <div className="w-14 shrink-0">
                          {index === 0 && (
                            <label
                              htmlFor={`debt-article-qty-${index}`}
                              className="mb-1.5 block text-center text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                            >
                              Cant.
                            </label>
                          )}
                          <input
                            id={`debt-article-qty-${index}`}
                            type="number"
                            min="1"
                            step="1"
                            inputMode="numeric"
                            value={row.quantity}
                            onFocus={() => setActiveArticleRowId(null)}
                            onChange={(e) =>
                              handleUpdateArticleQuantity(row.id, e.target.value)
                            }
                            onBlur={(e) =>
                              handleUpdateArticleQuantity(row.id, e.target.value, true)
                            }
                            aria-label={
                              index === 0 ? undefined : `Cantidad artículo ${index + 1}`
                            }
                            className="h-[48px] w-14 appearance-none rounded-2xl border border-[#71717A]/70 bg-white px-1 text-center text-[15px] font-medium text-[#18181B] tabular-nums transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:border-white/40 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                          />
                        </div>

                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveArticleRow(row.id)}
                            aria-label={`Eliminar artículo ${index + 1}`}
                            data-testid={`remove-article-row-${index}`}
                            className="flex h-[48px] w-8 shrink-0 items-center justify-center rounded-xl text-[#71717A] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] dark:text-[#A1A1AA] dark:hover:bg-white/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddArticleRow}
                  data-testid="add-article-button"
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#71717A]/55 bg-white px-4 py-2.5 text-[14px] font-medium text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <span>Agregar artículo</span>
                  <Plus className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>

              {/* Field 3: Editable Auto-Calculated Amount (USD + Ref. Bs.) & Clean Date Input */}
              <div className="grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-3 pt-1">
                <div>
                  <label
                    htmlFor="debt-amount"
                    className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    ¿Cuánto fiarás?
                  </label>
                  <div className="relative flex h-[48px] items-center rounded-2xl border border-[#71717A]/70 bg-white transition-all focus-within:border-[#1C1C1C]/80 focus-within:ring-4 focus-within:ring-[#EAE7F2] dark:border-white/25 dark:bg-white/5 dark:focus-within:border-white/60 dark:focus-within:ring-white/12">
                    <input
                      id="debt-amount"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={amountInput}
                      onFocus={() => setActiveArticleRowId(null)}
                      onChange={(e) => setAmountInput(e.target.value)}
                      placeholder="0"
                      className="h-full w-full min-w-0 appearance-none bg-transparent pl-3.5 pr-12 text-[15px] font-medium text-[#18181B] tabular-nums placeholder:text-[#9A96A3] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:text-[#F4F4F5]"
                    />
                    <span className="pointer-events-none absolute right-3.5 text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                      USD
                    </span>
                  </div>
                  <p
                    data-testid="debt-amount-ves-preview"
                    className="mt-1.5 text-[11.5px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]"
                  >
                    Ref. Bs. {formatVesAmount(vesPreview)}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="debt-due-date"
                    className="mb-1.5 block truncate text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Fecha cobro (opcional)
                  </label>
                  <div className="relative flex h-[48px] items-center rounded-2xl border border-[#71717A]/70 bg-white transition-all focus-within:border-[#1C1C1C]/80 focus-within:ring-4 focus-within:ring-[#EAE7F2] dark:border-white/25 dark:bg-white/5 dark:focus-within:border-white/60 dark:focus-within:ring-white/12">
                    {!dueDateInput && !isDateFocused && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 text-[13.5px] text-[#9A96A3] dark:text-[#71717A]"
                      >
                        dd/mm/aaaa
                      </span>
                    )}
                    <input
                      ref={dateInputRef}
                      id="debt-due-date"
                      type="date"
                      value={dueDateInput}
                      onFocus={() => {
                        setIsDateFocused(true);
                        setActiveArticleRowId(null);
                      }}
                      onBlur={() => setIsDateFocused(false)}
                      onChange={(e) => setDueDateInput(e.target.value)}
                      className={`h-full w-full min-w-0 appearance-none bg-transparent pl-3.5 pr-10 text-[13.5px] leading-normal tabular-nums focus:outline-none [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:top-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-10 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-clear-button]:hidden [&::-webkit-datetime-edit-fields-wrapper]:p-0 [&::-webkit-datetime-edit]:p-0 [&::-webkit-inner-spin-button]:hidden ${
                        !dueDateInput && !isDateFocused
                          ? 'text-transparent'
                          : 'text-[#18181B] dark:text-[#F4F4F5]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={handleOpenDatePicker}
                      tabIndex={-1}
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 flex items-center justify-center text-[#71717A] dark:text-[#A1A1AA]"
                    >
                      <Calendar className="h-[18px] w-[18px]" strokeWidth={1.85} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Fixed Bottom 2-Column Action Footer */}
          <div className="shrink-0 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 dark:bg-[#19191F]">
            <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                data-testid="cancel-debt-button"
                className="rounded-2xl border border-[#1C1C1C] bg-white py-3.5 text-[15px] font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] disabled:opacity-50 dark:border-white/30 dark:bg-transparent dark:text-[#F4F4F5] dark:hover:bg-white/10"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={!canSave}
                data-testid="save-debt-button"
                className={`rounded-2xl py-3.5 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                  canSave
                    ? 'bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] active:bg-[#111111] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white'
                    : 'cursor-not-allowed bg-gray-100 text-gray-400 dark:bg-white/8 dark:text-white/30'
                }`}
              >
                {isSaving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
