import React, { useEffect, useState } from 'react';
import { Check, PackagePlus, X } from 'lucide-react';
import type { ProductItem } from '../types/wopy';
import {
  formatProductPrice,
  resolveCategoryIconKind,
} from '../utils/inventoryLogic';
import { CategoryIcon } from './CategoryIcon';

export type InventoryKpiModalKind = 'out_of_stock' | 'preorder' | null;

interface InventoryKpiSheetProps {
  kind: InventoryKpiModalKind;
  products: ProductItem[];
  onClose: () => void;
  onRestock: (productId: string, quantity: number) => void;
  onMarkReceived: (productId: string, quantity: number) => void;
}

export const InventoryKpiSheet: React.FC<InventoryKpiSheetProps> = ({
  kind,
  products,
  onClose,
  onRestock,
  onMarkReceived,
}) => {
  const [quantities, setQuantities] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!kind) return;
    const next: Record<string, string> = {};
    for (const p of products) {
      next[p.id] = '5';
    }
    setQuantities(next);
  }, [kind, products]);

  useEffect(() => {
    if (!kind) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [kind, onClose]);

  if (!kind) return null;

  const isPreorder = kind === 'preorder';
  const title = isPreorder ? 'Artículos en pre-orden' : 'Artículos agotados';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-kpi-sheet-title"
      data-testid={`kpi-sheet-${kind}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-t-3xl bg-white pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl dark:bg-[#19191F]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-1">
          <span
            aria-hidden="true"
            className="h-1.5 w-10 rounded-full bg-[#DFDCE6] dark:bg-white/20"
          />
        </div>

        <header className="relative flex h-12 shrink-0 items-center justify-between px-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            data-testid="close-kpi-sheet-button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>

          <h2
            id="inventory-kpi-sheet-title"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[16.5px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
          >
            {title}
          </h2>

          <span className="rounded-full bg-[#F3F2F6] px-2.5 py-0.5 text-[12px] font-semibold text-[#52525B] tabular-nums dark:bg-white/10 dark:text-[#A1A1AA]">
            {products.length}
          </span>
        </header>

        <div className="flex-1 overflow-y-auto px-4 pt-2 pb-3 sm:px-6">
          {products.length === 0 ? (
            <div
              data-testid="kpi-sheet-empty"
              className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-10 text-center dark:border-white/15"
            >
              <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                {isPreorder
                  ? 'No tienes artículos pendientes en pre-orden.'
                  : '¡Todo al día! No tienes productos agotados.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3" data-testid="kpi-sheet-list">
              {products.map((product) => {
                const rawQty = quantities[product.id] ?? '5';
                const parsedQty = Math.max(1, Math.round(Number(rawQty) || 1));

                return (
                  <li
                    key={product.id}
                    data-testid={`kpi-sheet-item-${product.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E3EA] bg-white p-3 dark:border-white/12 dark:bg-white/5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100 text-[#71717A] dark:bg-white/10 dark:text-[#A1A1AA]">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <CategoryIcon
                            kind={resolveCategoryIconKind(
                              product.category,
                              product.name
                            )}
                            className="h-6 w-6"
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                          {formatProductPrice(product.price)} · {product.category}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        aria-label={`Unidades para ${product.name}`}
                        value={rawQty}
                        onChange={(e) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        className="h-10 w-12 appearance-none rounded-xl border border-[#DFDCE6] bg-white px-1 text-center text-[13.5px] font-semibold text-[#18181B] tabular-nums transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:border-white/20 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:focus:ring-white/12"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          isPreorder
                            ? onMarkReceived(product.id, parsedQty)
                            : onRestock(product.id, parsedQty)
                        }
                        data-testid={`kpi-action-${product.id}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1C1C1C] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] active:scale-[0.98] dark:bg-[#F4F4F5] dark:text-[#18181B]"
                      >
                        {isPreorder ? (
                          <>
                            <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                            <span>Recibido</span>
                          </>
                        ) : (
                          <>
                            <PackagePlus className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>Reponer</span>
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
