import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Maximize2,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ProductItem } from '../types/wopy';
import {
  convertUsdToVes,
  formatVesAmount,
  normalizeSearchText,
} from '../utils/debtLogic';
import { compressProductImageFile } from '../utils/imageCompression';
import {
  type CreateProductInput,
  resolveCategoryIconKind,
} from '../utils/inventoryLogic';
import { CategoryIcon } from './CategoryIcon';
import { WopySelect, type WopySelectOption } from './WopySelect';

interface RegisterProductModalProps {
  isOpen: boolean;
  editingProduct: ProductItem | null;
  products: ProductItem[];
  bcvRate: number;
  categories: string[];
  onClose: () => void;
  onCreateCategory: (categoryName: string) => Promise<void> | void;
  onSaveCreate: (input: CreateProductInput) => Promise<void> | void;
  onSaveEdit: (
    productId: string,
    updates: Partial<ProductItem>
  ) => Promise<void> | void;
  onDeleteProduct?: (productId: string) => Promise<void> | void;
}

export const RegisterProductModal: React.FC<RegisterProductModalProps> = ({
  isOpen,
  editingProduct,
  products,
  bcvRate,
  categories,
  onClose,
  onCreateCategory,
  onSaveCreate,
  onSaveEdit,
  onDeleteProduct,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [sizes, setSizes] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [stockInput, setStockInput] = useState('1');
  const [imageUrl, setImageUrl] = useState('');
  const [isChangingPhoto, setIsChangingPhoto] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isImageFullscreenOpen, setIsImageFullscreenOpen] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const newCategoryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category || '');
      setIsCreatingCategory(false);
      setNewCategoryName('');
      setSizes(editingProduct.sizes || '');
      setPriceInput(String(editingProduct.price));
      setStockInput(String(Math.max(0, editingProduct.stock)));
      setImageUrl(editingProduct.imageUrl || '');
      setConfirmDelete(false);
    } else {
      setName('');
      setCategory('');
      setIsCreatingCategory(false);
      setNewCategoryName('');
      setSizes('');
      setPriceInput('');
      setStockInput('1');
      setImageUrl('');
      setConfirmDelete(false);
    }
    setIsChangingPhoto(false);
    setIsProcessingImage(false);
    setIsImageFullscreenOpen(false);
    setImageError(null);
    setIsSaving(false);
  }, [isOpen, editingProduct]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (isImageFullscreenOpen) {
          setIsImageFullscreenOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isImageFullscreenOpen, onClose]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of categories) {
      counts[normalizeSearchText(cat)] = 0;
    }
    for (const prod of products) {
      const key = normalizeSearchText(prod.category);
      if (key) {
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    return counts;
  }, [categories, products]);

  const categoryOptions = useMemo<Array<WopySelectOption<string>>>(() => {
    const merged = [...categories];
    if (
      category &&
      !merged.some((c) => normalizeSearchText(c) === normalizeSearchText(category))
    ) {
      merged.push(category);
    }
    return merged.map((cat) => ({
      value: cat,
      label: cat,
      count: categoryCounts[normalizeSearchText(cat)] ?? 0,
      icon: <CategoryIcon kind={resolveCategoryIconKind(cat)} className="h-4 w-4" />,
    }));
  }, [categories, category, categoryCounts]);

  const parsedPrice = useMemo(() => {
    const cleaned = priceInput.replace(',', '.').trim();
    if (!cleaned) return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [priceInput]);

  const vesPreview = useMemo(
    () => convertUsdToVes(parsedPrice, bcvRate),
    [parsedPrice, bcvRate]
  );

  const parsedStock = Math.max(0, Math.round(Number(stockInput) || 0));

  const canSave =
    name.trim().length > 0 &&
    category.trim().length > 0 &&
    parsedPrice > 0 &&
    !isProcessingImage &&
    !isSaving;

  const handleConfirmNewCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed || isSaving) return;
    setIsSaving(true);
    try {
      await onCreateCategory(trimmed);
      setCategory(trimmed);
      setNewCategoryName('');
      setIsCreatingCategory(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.type && !file.type.startsWith('image/')) {
      setImageError('Selecciona un archivo de imagen válido.');
      return;
    }

    setImageError(null);
    setIsProcessingImage(true);
    try {
      const compressedDataUrl = await compressProductImageFile(file, {
        maxDimension: 900,
        quality: 0.8,
      });
      setImageUrl(compressedDataUrl);
      setIsChangingPhoto(false);
    } catch {
      setImageError('No se pudo procesar la foto. Intenta de nuevo.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;

    setIsSaving(true);
    try {
      if (editingProduct) {
        await onSaveEdit(editingProduct.id, {
          name: name.trim(),
          category: category.trim(),
          price: parsedPrice,
          sizes: sizes.trim() || 'Única',
          stock: parsedStock,
          isPreorder: parsedStock > 0 ? false : editingProduct.isPreorder,
          imageUrl: imageUrl.trim(),
        });
      } else {
        await onSaveCreate({
          name: name.trim(),
          category: category.trim(),
          price: parsedPrice,
          sizes: sizes.trim() || 'Única',
          stock: parsedStock,
          isPreorder: false,
          imageUrl: imageUrl.trim() || undefined,
        });
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white pt-[env(safe-area-inset-top)] dark:bg-[#19191F]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      data-testid="register-product-modal"
    >
      {/* Centered Single-Line Header */}
      <header className="shrink-0">
        <div className="relative mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            data-testid="close-product-modal-button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>

          <h2
            id="product-modal-title"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
          >
            {editingProduct ? 'Editar producto' : 'Registrar nuevo producto'}
          </h2>

          {editingProduct && onDeleteProduct ? (
            <button
              type="button"
              onClick={() => setConfirmDelete((prev) => !prev)}
              aria-label="Eliminar producto"
              data-testid="delete-product-trigger"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]/60 dark:text-[#FCA5A5] dark:hover:bg-white/10"
            >
              <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          ) : (
            <div className="h-10 w-10 shrink-0" aria-hidden="true" />
          )}
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
          <div className="mx-auto w-full max-w-2xl space-y-4">
            {editingProduct && confirmDelete && onDeleteProduct && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 dark:border-[#7F1D1D] dark:bg-[#3A1920]">
                <p className="text-[13px] font-medium text-[#991B1B] dark:text-[#FECACA]">
                  ¿Eliminar «{editingProduct.name}» del inventario?
                </p>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#18181B] dark:bg-white/10 dark:text-[#F4F4F5]"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={async () => {
                      setIsSaving(true);
                      try {
                        await onDeleteProduct(editingProduct.id);
                        onClose();
                      } finally {
                        setIsSaving(false);
                      }
                    }}
                    data-testid="confirm-delete-product-button"
                    className="rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
                  >
                    Sí, eliminar
                  </button>
                </div>
              </div>
            )}

            {/* Campo 1: Nombre del producto */}
            <div>
              <label
                htmlFor="product-name-input"
                className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
              >
                Nombre del producto
              </label>
              <input
                id="product-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Zapatos Converse blancos"
                data-testid="product-name-input"
                className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
              />
            </div>

            {/* Campo 2: Categoría + Botón Crear nueva categoría */}
            <div className="space-y-3">
              <WopySelect
                id="product-category-select"
                label="Categoría"
                value={category}
                placeholder="Selecciona una categoría"
                options={categoryOptions}
                onChange={setCategory}
                testIdPrefix="product-select-category"
              />

              {!isCreatingCategory ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingCategory(true);
                    window.requestAnimationFrame(() => {
                      newCategoryInputRef.current?.focus();
                    });
                  }}
                  data-testid="create-category-button"
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#1C1C1C]/85 bg-white px-4 py-2.5 text-[14.5px] font-medium text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:border-white/30 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <span>Crear nueva categoría</span>
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={2} />
                </button>
              ) : (
                <div
                  data-testid="create-category-inline"
                  className="rounded-2xl border border-[#E5E3EA] bg-[#FAF9FC] p-3 dark:border-white/15 dark:bg-white/5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#18181B] shadow-xs dark:bg-[#19191F] dark:text-[#F4F4F5]"
                      title="Icono detectado automáticamente"
                    >
                      <CategoryIcon
                        kind={resolveCategoryIconKind(newCategoryName)}
                        className="h-5 w-5"
                      />
                    </div>
                    <input
                      ref={newCategoryInputRef}
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleConfirmNewCategory();
                        }
                      }}
                      placeholder="Ej: Relojes, Camisas, Carteras"
                      aria-label="Nombre de la nueva categoría"
                      data-testid="new-category-name-input"
                      className="h-10 min-w-0 flex-1 rounded-xl border border-[#71717A]/70 bg-white px-3 text-[14px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingCategory(false);
                        setNewCategoryName('');
                      }}
                      className="rounded-xl px-3 py-1.5 text-[12.5px] font-medium text-[#52525B] hover:bg-black/5 dark:text-[#A1A1AA] dark:hover:bg-white/10"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={!newCategoryName.trim()}
                      onClick={handleConfirmNewCategory}
                      data-testid="confirm-create-category-button"
                      className={`rounded-xl px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                        newCategoryName.trim()
                          ? 'bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                          : 'cursor-not-allowed bg-gray-200 text-gray-400 dark:bg-white/10 dark:text-white/30'
                      }`}
                    >
                      Agregar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Campo 3: Fila 2 columnas — Talla y Precio */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="product-sizes-input"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  Talla
                </label>
                <input
                  id="product-sizes-input"
                  type="text"
                  value={sizes}
                  onChange={(e) => setSizes(e.target.value)}
                  placeholder="Ej. 32"
                  data-testid="product-sizes-input"
                  className="h-[48px] w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                />
              </div>

              <div>
                <label
                  htmlFor="product-price-input"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  Precio
                </label>
                <div className="relative flex h-[48px] items-center rounded-2xl border border-[#71717A]/70 bg-white transition-all focus-within:border-[#1C1C1C]/80 focus-within:ring-4 focus-within:ring-[#EAE7F2] dark:border-white/25 dark:bg-white/5 dark:focus-within:border-white/60 dark:focus-within:ring-white/12">
                  <input
                    id="product-price-input"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    placeholder="0"
                    data-testid="product-price-input"
                    className="h-full w-full min-w-0 appearance-none bg-transparent pl-3.5 pr-12 text-[15px] font-medium text-[#18181B] tabular-nums placeholder:text-[#9A96A3] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:text-[#F4F4F5]"
                  />
                  <span className="pointer-events-none absolute right-3.5 text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    USD
                  </span>
                </div>
                {parsedPrice > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                    ≈ Bs. {formatVesAmount(vesPreview)}
                  </p>
                )}
              </div>
            </div>

            {/* Campo 4: Cantidad en stock (Stepper horizontal) */}
            <div>
              <label
                htmlFor="product-stock-input"
                className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
              >
                Cantidad en stock
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Disminuir stock"
                  data-testid="product-stock-decrement"
                  onClick={() =>
                    setStockInput((prev) =>
                      String(Math.max(0, Math.round(Number(prev) || 0) - 1))
                    )
                  }
                  className="flex h-[48px] w-[52px] shrink-0 items-center justify-center rounded-2xl border border-[#1C1C1C]/85 bg-white text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:border-white/30 dark:bg-white/5 dark:text-[#F4F4F5]"
                >
                  <Minus className="h-4 w-4" strokeWidth={2} />
                </button>

                <input
                  id="product-stock-input"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={stockInput}
                  onChange={(e) => setStockInput(e.target.value)}
                  data-testid="product-stock-input"
                  className="h-[48px] min-w-0 flex-1 appearance-none rounded-2xl border border-[#1C1C1C]/85 bg-white px-3 text-center text-[15px] font-medium text-[#18181B] tabular-nums transition-all focus:border-[#1C1C1C] focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:border-white/30 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                />

                <button
                  type="button"
                  aria-label="Aumentar stock"
                  data-testid="product-stock-increment"
                  onClick={() =>
                    setStockInput((prev) =>
                      String(Math.max(0, Math.round(Number(prev) || 0) + 1))
                    )
                  }
                  className="flex h-[48px] w-[52px] shrink-0 items-center justify-center rounded-2xl border border-[#1C1C1C]/85 bg-white text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:border-white/30 dark:bg-white/5 dark:text-[#F4F4F5]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Campo 5: Imagen del producto (Cámara o Galería + Previsualización) */}
            <div>
              <span className="mb-2 block text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
                Foto del producto (opcional)
              </span>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageFile}
                className="hidden"
                tabIndex={-1}
                data-testid="product-camera-input"
              />

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFile}
                className="hidden"
                tabIndex={-1}
                data-testid="product-gallery-input"
              />

              {imageUrl ? (
                <div
                  data-testid="product-image-preview-card"
                  className="overflow-hidden rounded-2xl border border-[#E5E3EA] bg-gray-100 dark:border-white/15 dark:bg-white/8"
                >
                  <div className="relative h-40 w-full overflow-hidden bg-gray-100 dark:bg-white/8">
                    <button
                      type="button"
                      disabled={isProcessingImage}
                      onClick={() => setIsImageFullscreenOpen(true)}
                      aria-label="Ampliar foto del producto"
                      data-testid="product-image-zoom-button"
                      className="group relative block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7C5CFC]"
                    >
                      <img
                        src={imageUrl}
                        alt={name || 'Imagen del producto'}
                        referrerPolicy="no-referrer"
                        data-testid="product-image-preview"
                        className="h-full w-full object-cover object-center transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                      {!isProcessingImage && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-black/50 text-white backdrop-blur-xs transition-transform group-hover:scale-105"
                        >
                          <Maximize2 className="h-4 w-4" strokeWidth={2} />
                        </span>
                      )}
                    </button>
                    {isProcessingImage && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-[13px] font-medium text-white backdrop-blur-[1px]">
                        Optimizando foto...
                      </div>
                    )}
                  </div>

                  {!isChangingPhoto ? (
                    <div className="flex items-center justify-between gap-2 border-t border-[#E5E3EA] bg-white px-3.5 py-2.5 dark:border-white/12 dark:bg-[#19191F]">
                      <button
                        type="button"
                        disabled={isProcessingImage}
                        onClick={() => setIsChangingPhoto(true)}
                        data-testid="product-change-photo-button"
                        className="text-[13px] font-semibold text-[#18181B] hover:underline disabled:opacity-50 dark:text-[#F4F4F5]"
                      >
                        Cambiar foto
                      </button>
                      <button
                        type="button"
                        disabled={isProcessingImage}
                        onClick={() => {
                          setImageUrl('');
                          setIsChangingPhoto(false);
                          setImageError(null);
                        }}
                        data-testid="product-remove-photo-button"
                        className="text-[13px] font-semibold text-[#B91C1C] hover:underline disabled:opacity-50 dark:text-[#FCA5A5]"
                      >
                        Quitar
                      </button>
                    </div>
                  ) : (
                    <div
                      data-testid="product-change-photo-selector"
                      className="space-y-2 border-t border-[#E5E3EA] bg-white p-2.5 dark:border-white/12 dark:bg-[#19191F]"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isProcessingImage}
                          onClick={() => cameraInputRef.current?.click()}
                          data-testid="product-take-photo-button"
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DFDCE6] bg-[#FAF9FC] px-3 py-2 text-[13px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] disabled:opacity-50 dark:border-white/20 dark:bg-white/8 dark:text-[#F4F4F5] dark:hover:bg-white/12"
                        >
                          <Camera className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                          <span>Tomar foto</span>
                        </button>
                        <button
                          type="button"
                          disabled={isProcessingImage}
                          onClick={() => galleryInputRef.current?.click()}
                          data-testid="product-choose-gallery-button"
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DFDCE6] bg-[#FAF9FC] px-3 py-2 text-[13px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] disabled:opacity-50 dark:border-white/20 dark:bg-white/8 dark:text-[#F4F4F5] dark:hover:bg-white/12"
                        >
                          <ImageIcon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                          <span>Elegir de galería</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsChangingPhoto(false)}
                        className="w-full py-1 text-center text-[12px] font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                      >
                        Cancelar cambio
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  data-testid="product-image-picker"
                  className="rounded-2xl border border-dashed border-[#DFDCE6] bg-[#FAF9FC] p-3 dark:border-white/15 dark:bg-white/5"
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isProcessingImage}
                      onClick={() => cameraInputRef.current?.click()}
                      data-testid="product-take-photo-button"
                      className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E5E3EA] bg-white px-3 py-4 text-[#18181B] shadow-2xs transition-colors hover:bg-[#F3F2F6] active:scale-[0.99] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none disabled:opacity-50 dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                    >
                      <Camera className="h-5 w-5" strokeWidth={1.85} />
                      <span className="text-[13px] font-semibold">Tomar foto</span>
                    </button>

                    <button
                      type="button"
                      disabled={isProcessingImage}
                      onClick={() => galleryInputRef.current?.click()}
                      data-testid="product-choose-gallery-button"
                      className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#E5E3EA] bg-white px-3 py-4 text-[#18181B] shadow-2xs transition-colors hover:bg-[#F3F2F6] active:scale-[0.99] focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none disabled:opacity-50 dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                    >
                      <ImageIcon className="h-5 w-5" strokeWidth={1.85} />
                      <span className="text-[13px] font-semibold">
                        Elegir de galería
                      </span>
                    </button>
                  </div>
                  {isProcessingImage && (
                    <p className="mt-2 text-center text-[12px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                      Optimizando foto...
                    </p>
                  )}
                </div>
              )}

              {imageError && (
                <p className="mt-1.5 text-[12.5px] font-medium text-[#DC2626]">
                  {imageError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Fixed Bottom 2-Column Symmetric Buttons */}
        <div className="shrink-0 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 dark:bg-[#19191F]">
          <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              data-testid="cancel-product-button"
              className="rounded-2xl border border-[#1C1C1C] bg-white py-3.5 text-[15px] font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] disabled:opacity-50 dark:border-white/30 dark:bg-transparent dark:text-[#F4F4F5]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSave}
              data-testid="save-product-button"
              className={`rounded-2xl py-3.5 text-[15px] font-semibold transition-colors ${
                canSave
                  ? 'bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] active:bg-[#111111] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                  : 'cursor-not-allowed bg-gray-100 text-gray-400 dark:bg-white/8 dark:text-white/30'
              }`}
            >
              {isSaving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </div>
      </form>

      {isImageFullscreenOpen && imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={name ? `Foto completa de ${name}` : 'Foto completa del producto'}
          data-testid="product-image-fullscreen-modal"
          onClick={() => setIsImageFullscreenOpen(false)}
          className="fixed inset-0 z-50 flex flex-col bg-black/92 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-sm"
        >
          <div className="flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
            <span className="truncate pr-3 text-[14px] font-medium text-white/90">
              {name.trim() || 'Foto del producto'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsImageFullscreenOpen(false);
              }}
              aria-label="Cerrar imagen"
              data-testid="close-fullscreen-image-button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-5 w-5" strokeWidth={2.2} />
            </button>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-6">
            <img
              src={imageUrl}
              alt={name || 'Foto del producto en pantalla completa'}
              referrerPolicy="no-referrer"
              data-testid="product-fullscreen-image"
              className="max-h-full max-w-full rounded-xl object-contain select-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};
