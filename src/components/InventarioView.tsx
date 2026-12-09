import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Menu, Plus, Search } from 'lucide-react';
import type {
  InventorySortOption,
  InventoryStockFilter,
  ProductItem,
} from '../types/wopy';
import {
  HEADER_ICON_BUTTON_CLASS,
  MAIN_CARD_BORDER_CLASS,
} from '../utils/cardStyles';
import {
  BCV_API_URL,
  convertUsdToVes,
  formatVesAmount,
  parseBcvApiResponse,
} from '../utils/debtLogic';
import {
  type CreateProductInput,
  type InventoryBadgeTone,
  calculateInventoryKpis,
  extractInventoryCategories,
  filterAndSortInventory,
  formatProductPrice,
  getInventoryFilterCounts,
  getProductBadgeInfo,
  resolveCategoryIconKind,
} from '../utils/inventoryLogic';
import { loadCachedBcvRate, saveCachedBcvRate } from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';
import {
  type InventoryKpiModalKind,
  InventoryKpiSheet,
} from './InventoryKpiSheet';
import { RegisterProductModal } from './RegisterProductModal';

interface InventarioViewProps {
  products: ProductItem[];
  customCategories: string[];
  onOpenMenu: () => void;
  onCreateCategory: (categoryName: string) => Promise<void> | void;
  onCreateProduct: (input: CreateProductInput) => Promise<void> | void;
  onUpdateProduct: (
    productId: string,
    updates: Partial<ProductItem>
  ) => Promise<void> | void;
  onDeleteProduct: (productId: string) => Promise<void> | void;
  onRestockProduct: (
    productId: string,
    quantity: number
  ) => Promise<void> | void;
  onMarkPreorderReceived: (
    productId: string,
    quantity: number
  ) => Promise<void> | void;
}

type ActiveFilterDropdown = 'stock' | 'category' | 'sort' | null;

const STOCK_FILTER_OPTIONS: Array<{
  value: InventoryStockFilter;
  label: string;
}> = [
  { value: 'all', label: 'Todo el stock' },
  { value: 'available', label: 'Disponibles' },
  { value: 'low', label: 'Stock bajo' },
  { value: 'out_of_stock', label: 'Agotados' },
  { value: 'preorder', label: 'Pre-orden' },
];

const SORT_OPTIONS: Array<{
  value: InventorySortOption;
  label: string;
}> = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'lowest_stock', label: 'Menor stock' },
  { value: 'highest_price', label: 'Mayor precio' },
  { value: 'lowest_price', label: 'Menor precio' },
];

function getStockBadgeStyle(tone: InventoryBadgeTone): string {
  switch (tone) {
    case 'green':
      return 'bg-green-100 text-green-900 dark:bg-[#194028] dark:text-[#BBF7D0]';
    case 'amber':
      return 'bg-amber-100 text-amber-900 dark:bg-[#4A3312] dark:text-[#FDE68A]';
    case 'red':
      return 'bg-red-100 text-red-900 dark:bg-[#5B2129] dark:text-[#FECACA]';
    case 'preorder':
      return 'bg-[#EFEFEF] text-[#3F3F46] dark:bg-white/15 dark:text-[#D4D4D8]';
  }
}

export const InventarioView: React.FC<InventarioViewProps> = ({
  products,
  customCategories,
  onOpenMenu,
  onCreateCategory,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRestockProduct,
  onMarkPreorderReceived,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<InventoryStockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [sortBy, setSortBy] = useState<InventorySortOption>('recent');
  const [openDropdown, setOpenDropdown] = useState<ActiveFilterDropdown>(null);

  const [kpiSheetKind, setKpiSheetKind] = useState<InventoryKpiModalKind>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [bcvRate, setBcvRate] = useState<number>(() => loadCachedBcvRate());

  const filterAreaRef = useRef<HTMLDivElement | null>(null);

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
        // Keep cached/fallback rate silently when offline
      }
    };
    void fetchOfficialRate();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        filterAreaRef.current &&
        !filterAreaRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  const categories = useMemo(
    () => extractInventoryCategories(products, customCategories, false),
    [products, customCategories]
  );

  const kpis = useMemo(() => calculateInventoryKpis(products), [products]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortInventory(products, {
        query: searchQuery,
        stockFilter,
        category: categoryFilter,
        sortBy,
      }),
    [products, searchQuery, stockFilter, categoryFilter, sortBy]
  );

  const filterCounts = useMemo(
    () =>
      getInventoryFilterCounts(
        products,
        {
          query: searchQuery,
          stockFilter,
          category: categoryFilter,
        },
        categories
      ),
    [products, searchQuery, stockFilter, categoryFilter, categories]
  );

  const stockTriggerLabel =
    STOCK_FILTER_OPTIONS.find((opt) => opt.value === stockFilter)?.label ??
    'Todo el stock';

  const sortTriggerLabel =
    sortBy === 'recent'
      ? 'Ordenar por'
      : SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Ordenar por';

  const kpiModalProducts =
    kpiSheetKind === 'preorder'
      ? kpis.preorderProducts
      : kpiSheetKind === 'out_of_stock'
        ? kpis.outOfStockProducts
        : [];

  return (
    <div
      data-testid="view-inventario"
      className="relative flex h-full w-full flex-col bg-white text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-20 shrink-0 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm dark:bg-[#111115]/95">
        <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Abrir menú"
            data-testid="inventario-menu-button"
            className={HEADER_ICON_BUTTON_CLASS}
          >
            <Menu className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>

          <h1 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[18px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Inventario
          </h1>

          <div className="h-11 w-11" aria-hidden="true" />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-2 pb-28 sm:px-6">
        <div className="mx-auto w-full max-w-2xl">
          {/* Quick Search Bar */}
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
              data-testid="inventario-search-input"
              className="w-full rounded-2xl border border-[#DFDCE6] bg-white py-3 pl-11 pr-4 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:placeholder:text-[#71717A] dark:focus:border-white/60 dark:focus:ring-white/12"
            />
          </div>

          {/* Interactive 2-Column KPI Cards */}
          <section
            aria-label="Resumen de inventario"
            className="mt-3.5 grid grid-cols-2 gap-3"
          >
            <button
              type="button"
              onClick={() => setKpiSheetKind('out_of_stock')}
              data-testid="kpi-out-of-stock"
              className={`flex flex-col justify-between rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#FAF9FC] active:scale-[0.99] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:bg-[#19191F] dark:hover:bg-white/8`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  Agotados
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
                  strokeWidth={2}
                />
              </div>
              <span
                data-testid="kpi-out-of-stock-value"
                className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
              >
                {kpis.outOfStockCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setKpiSheetKind('preorder')}
              data-testid="kpi-preorder"
              className={`flex flex-col justify-between rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#FAF9FC] active:scale-[0.99] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:bg-[#19191F] dark:hover:bg-white/8`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  Pre ordenados
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
                  strokeWidth={2}
                />
              </div>
              <span
                data-testid="kpi-preorder-value"
                className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
              >
                {kpis.preorderCount}
              </span>
            </button>
          </section>

          {/* Horizontal Scrollable Filter Pills + Popover Listbox */}
          <div ref={filterAreaRef} className="relative mt-3.5">
            <div
              className="-mx-1 -my-1.5 flex items-center gap-2 overflow-x-auto px-1 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Filtros de inventario"
            >
              {/* 1. Stock */}
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'stock' ? null : 'stock'))
                }
                aria-expanded={openDropdown === 'stock'}
                data-testid="filter-pill-stock"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'stock'
                    ? stockFilter !== 'all'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : stockFilter !== 'all'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>{stockTriggerLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'stock' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>

              {/* 2. Categorías */}
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) =>
                    prev === 'category' ? null : 'category'
                  )
                }
                aria-expanded={openDropdown === 'category'}
                data-testid="filter-pill-category"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'category'
                    ? categoryFilter !== 'Todas'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : categoryFilter !== 'Todas'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>
                  {categoryFilter === 'Todas'
                    ? 'Todas las categorías'
                    : categoryFilter}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'category' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>

              {/* 3. Ordenar */}
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'sort' ? null : 'sort'))
                }
                aria-expanded={openDropdown === 'sort'}
                data-testid="filter-pill-sort"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'sort'
                    ? sortBy !== 'recent'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : sortBy !== 'recent'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>{sortTriggerLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'sort' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>
            </div>

            {openDropdown && (
              <div
                role="listbox"
                data-testid={`filter-menu-${openDropdown}`}
                className={`absolute top-full z-30 mt-2 min-w-[238px] rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-[0_10px_28px_rgba(20,10,30,0.10)] dark:border-white/15 dark:bg-[#22222A] ${
                  openDropdown === 'stock'
                    ? 'left-0'
                    : openDropdown === 'category'
                      ? 'left-1/2 -translate-x-1/2'
                      : 'right-0'
                }`}
              >
                {openDropdown === 'stock' &&
                  STOCK_FILTER_OPTIONS.map((opt) => {
                    const isSelected = stockFilter === opt.value;
                    const count = filterCounts.stock[opt.value] ?? 0;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setStockFilter(opt.value);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                            isSelected
                              ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:bg-[#111115] dark:text-[#F4F4F5]'
                              : 'bg-gray-100 text-[#52525B] dark:bg-white/10 dark:text-[#A1A1AA]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}

                {openDropdown === 'category' &&
                  ['Todas', ...categories].map((cat) => {
                    const isSelected = categoryFilter === cat;
                    const count = filterCounts.category[cat] ?? 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setCategoryFilter(cat);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {cat !== 'Todas' && (
                            <CategoryIcon
                              kind={resolveCategoryIconKind(cat)}
                              className="h-4 w-4 shrink-0 text-[#52525B] dark:text-[#A1A1AA]"
                            />
                          )}
                          <span className="truncate">
                            {cat === 'Todas' ? 'Todas las categorías' : cat}
                          </span>
                        </span>
                        <span
                          className={`inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                            isSelected
                              ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:bg-[#111115] dark:text-[#F4F4F5]'
                              : 'bg-gray-100 text-[#52525B] dark:bg-white/10 dark:text-[#A1A1AA]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}

                {openDropdown === 'sort' &&
                  SORT_OPTIONS.map((opt) => {
                    const isSelected = sortBy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSortBy(opt.value);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
              </div>
            )}
          </div>

          {/* 2-Column Product Grid */}
          <section className="mt-4" aria-label="Catálogo de inventario">
            {filteredProducts.length === 0 ? (
              <div
                data-testid="inventario-empty-state"
                className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-10 text-center dark:border-white/15"
              >
                <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {products.length === 0
                    ? 'Aún no tienes productos registrados.'
                    : 'No se encontraron productos con esos filtros.'}
                </p>
              </div>
            ) : (
              <div
                data-testid="inventario-grid"
                className="grid grid-cols-2 gap-3 sm:grid-cols-3"
              >
                {filteredProducts.map((product) => {
                  const badge = getProductBadgeInfo(product);
                  const vesAmount = convertUsdToVes(product.price, bcvRate);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        setEditingProduct(product);
                        setIsProductModalOpen(true);
                      }}
                      data-testid={`product-card-${product.id}`}
                      className={`flex flex-col overflow-hidden rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white text-left transition-colors hover:bg-[#FAF9FC] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#19191F] dark:hover:bg-white/6`}
                    >
                      {/* Top Image Slot (uploaded image or centered category icon) */}
                      <div className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-t-xl bg-gray-100 text-[#71717A] dark:bg-white/8 dark:text-[#A1A1AA]">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-center"
                          />
                        ) : (
                          <CategoryIcon
                            kind={
                              product.iconKey ??
                              resolveCategoryIconKind(
                                product.category,
                                product.name
                              )
                            }
                            className="h-10 w-10"
                          />
                        )}
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col justify-between p-3">
                        <div>
                          <h2 className="line-clamp-2 text-[14px] font-bold leading-snug text-[#18181B] dark:text-[#F4F4F5]">
                            {product.name}
                          </h2>
                          <p className="mt-0.5 text-[14px] font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                            {formatProductPrice(product.price)}
                          </p>
                          {vesAmount > 0 && (
                            <p className="text-[11px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                              ≈ Bs. {formatVesAmount(vesAmount)}
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5">
                          <span
                            data-testid={`product-badge-${product.id}`}
                            className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${getStockBadgeStyle(
                              badge.tone
                            )}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Fixed Bottom CTA Button (#1C1C1C) */}
      <div className="pointer-events-none sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 dark:from-[#111115] dark:via-[#111115]/95">
        <div className="mx-auto w-full max-w-2xl">
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setIsProductModalOpen(true);
            }}
            data-testid="register-product-button"
            className="pointer-events-auto flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1C1C] px-5 py-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
          >
            <span>Registrar nuevo producto</span>
            <Plus className="h-5 w-5 shrink-0" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* KPI Quick-View Bottom Sheet (Agotados / Pre ordenados) */}
      <InventoryKpiSheet
        kind={kpiSheetKind}
        products={kpiModalProducts}
        onClose={() => setKpiSheetKind(null)}
        onRestock={onRestockProduct}
        onMarkReceived={onMarkPreorderReceived}
      />

      {/* Full-Screen Register / Edit Product Modal */}
      <RegisterProductModal
        isOpen={isProductModalOpen}
        editingProduct={editingProduct}
        products={products}
        bcvRate={bcvRate}
        categories={categories}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onCreateCategory={onCreateCategory}
        onSaveCreate={onCreateProduct}
        onSaveEdit={onUpdateProduct}
        onDeleteProduct={onDeleteProduct}
      />
    </div>
  );
};
