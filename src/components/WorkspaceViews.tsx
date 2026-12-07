import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  MessageSquareText,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  Customer,
  NoteItem,
  ProductItem,
  StoreSettings,
  ToolId,
} from '../types/wopy';
import { findCustomersByQuery } from '../utils/customerLogic';

interface WorkspaceViewsProps {
  activeTool: Exclude<ToolId, 'chat'>;
  onPopBack: () => void;
  onBackToChat: (prefillPrompt?: string) => void;
  customers: Customer[];
  onSelectCustomer: (customer: Customer) => void;
  onCreateCustomerManual: () => void;
  notes: NoteItem[];
  onAddNote: (text: string) => void;
  onToggleNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  products: ProductItem[];
  onAddProduct: (product: Omit<ProductItem, 'id'>) => void;
  onAdjustStock: (id: string, delta: number) => void;
  storeSettings: StoreSettings;
  onSaveStoreSettings: (settings: StoreSettings) => void;
}

const TOOL_TITLES: Record<Exclude<ToolId, 'chat'>, string> = {
  libreta: 'Libreta',
  clientes: 'Clientes',
  inventario: 'Inventario',
  notas: 'Notas',
  tienda: 'Tienda',
  agentes: 'Agentes',
  conocimiento: 'Conocimiento',
  campanas: 'Campañas',
  canales: 'Canales',
};

export const WorkspaceViews: React.FC<WorkspaceViewsProps> = ({
  activeTool,
  onPopBack,
  onBackToChat,
  customers,
  onSelectCustomer,
  onCreateCustomerManual,
  notes,
  onAddNote,
  onToggleNote,
  onDeleteNote,
  products,
  onAddProduct,
  onAdjustStock,
  storeSettings,
  onSaveStoreSettings,
}) => {
  const [customerSearch, setCustomerSearch] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productSizes, setProductSizes] = useState('S, M, L');
  const [campaignDraft, setCampaignDraft] = useState(
    '¡Hola! Llegó nueva colección esta semana a la tienda. Escríbenos si quieres apartar tu talla.'
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  const filteredCustomers = useMemo(
    () => findCustomersByQuery(customers, customerSearch),
    [customers, customerSearch]
  );

  const handleSettingsUpdate = (patch: Partial<StoreSettings>) => {
    onSaveStoreSettings({ ...storeSettings, ...patch });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 1800);
  };

  return (
    <main
      className="flex-1 overflow-y-auto px-4 pt-2 pb-6 sm:px-6"
      data-testid={`view-${activeTool}`}
    >
      <div className="mx-auto w-full max-w-2xl">
        {/* Sub-view Header */}
        <div className="mb-4 flex items-center justify-between border-b border-[#F1EFF5] pb-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPopBack}
              aria-label="Volver"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1C1C1C] bg-white text-[#18181B] shadow-2xs hover:bg-[#FAFAFB] dark:border-white/25 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold text-[#18181B] dark:text-[#F4F4F5]">
              {TOOL_TITLES[activeTool]}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => onBackToChat()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F2F6] px-3.5 py-1.5 text-xs font-semibold text-[#18181B] hover:bg-[#E7E5EE] dark:bg-white/10 dark:text-[#F4F4F5] dark:hover:bg-white/15"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[#7C5CFC]" />
            <span>Ir al Chat</span>
          </button>
        </div>

        {/* CLIENTES */}
        {activeTool === 'clientes' && (
          <div className="space-y-3" data-testid="clientes-view-list">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Buscar cliente o WhatsApp..."
                  aria-label="Buscar clientes"
                  className="w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] py-2.5 pl-9 pr-3 text-sm text-[#18181B] placeholder:text-[#71717A] focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onCreateCustomerManual}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#140A1E] px-3.5 text-xs font-semibold text-white hover:bg-[#231433]"
              >
                <Plus className="h-4 w-4" />
                <span>Nuevo</span>
              </button>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#E5E3EA] p-6 text-center">
                <p className="text-sm font-medium text-[#52525B]">
                  {customers.length === 0
                    ? 'Aún no tienes clientes registrados.'
                    : 'No se encontraron coincidencias.'}
                </p>
                <button
                  type="button"
                  onClick={() => onBackToChat()}
                  className="mt-3 rounded-xl bg-[#F3F2F6] px-4 py-2 text-xs font-semibold text-[#18181B] hover:bg-[#EAE7F0]"
                >
                  Registrar desde el Chat
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCustomer(c)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#1C1C1C] bg-white px-4 py-3 text-left shadow-2xs transition-colors hover:bg-[#FAFAFB]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15.5px] font-semibold text-[#18181B]">
                        {c.name}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-[#71717A] tabular-nums">
                        {c.whatsapp || 'Sin WhatsApp'}
                        {c.preferredSize ? ` · Talla ${c.preferredSize}` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#89D0F8] px-3 py-0.5 text-xs font-medium text-[#0C3B59] whitespace-nowrap">
                      {c.badgeLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* LIBRETA */}
        {activeTool === 'libreta' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteInput.trim()) return;
                onAddNote(noteInput.trim());
                setNoteInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Anota un pendiente o encargo de clienta..."
                aria-label="Nueva nota"
                className="min-w-0 flex-1 rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3.5 py-2.5 text-sm text-[#18181B] focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#140A1E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#231433]"
              >
                Anotar
              </button>
            </form>

            {notes.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#E5E3EA] p-6 text-center text-sm text-[#71717A]">
                Tu libreta está limpia. Escribe recordatorios de entregas, arreglos o pedidos.
              </p>
            ) : (
              <ul className="space-y-2">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#1C1C1C] bg-white px-3.5 py-2.5 shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleNote(n.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          n.completed
                            ? 'border-[#140A1E] bg-[#140A1E] text-white'
                            : 'border-[#D4D0E0]'
                        }`}
                      >
                        {n.completed && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span
                        className={`text-sm ${
                          n.completed
                            ? 'text-[#71717A] line-through'
                            : 'text-[#18181B]'
                        }`}
                      >
                        {n.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(n.id)}
                      aria-label="Eliminar nota"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#71717A] hover:bg-[#F3F2F6] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* INVENTARIO */}
        {activeTool === 'inventario' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!productName.trim()) return;
                onAddProduct({
                  name: productName.trim(),
                  category: 'Ropa',
                  price: Number(productPrice) || 0,
                  sizes: productSizes.trim() || 'Única',
                  stock: 5,
                });
                setProductName('');
                setProductPrice('');
              }}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-[#E5E3EA] bg-[#FAF9FC] p-3 sm:grid-cols-12"
            >
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Nombre de producto..."
                className="rounded-xl border border-[#E5E3EA] bg-white px-3 py-2 text-sm sm:col-span-5"
              />
              <input
                type="number"
                value={productPrice}
                onChange={(e) => setProductPrice(e.target.value)}
                placeholder="Precio"
                className="rounded-xl border border-[#E5E3EA] bg-white px-3 py-2 text-sm tabular-nums sm:col-span-3"
              />
              <input
                type="text"
                value={productSizes}
                onChange={(e) => setProductSizes(e.target.value)}
                placeholder="Tallas"
                className="rounded-xl border border-[#E5E3EA] bg-white px-3 py-2 text-sm sm:col-span-2"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#140A1E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#231433] sm:col-span-2"
              >
                Agregar
              </button>
            </form>

            <div className="space-y-2">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#1C1C1C] bg-white px-4 py-3 shadow-2xs"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#18181B]">
                      {p.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#71717A] tabular-nums">
                      ${p.price} · Tallas: {p.sizes}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAdjustStock(p.id, -1)}
                      aria-label={`Restar stock de ${p.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E3EA] text-sm font-semibold hover:bg-[#F3F2F6]"
                    >
                      -
                    </button>
                    <span className="w-8 text-center text-xs font-semibold tabular-nums">
                      {p.stock}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAdjustStock(p.id, 1)}
                      aria-label={`Sumar stock de ${p.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E3EA] text-sm font-semibold hover:bg-[#F3F2F6]"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TIENDA */}
        {activeTool === 'tienda' && (
          <div className="space-y-3 rounded-xl border border-[#1C1C1C] bg-white p-4 shadow-2xs">
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Nombre de la tienda
              </label>
              <input
                type="text"
                value={storeSettings.storeName}
                onChange={(e) => handleSettingsUpdate({ storeName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Horario de atención
              </label>
              <input
                type="text"
                value={storeSettings.hours}
                onChange={(e) => handleSettingsUpdate({ hours: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Moneda principal
              </label>
              <input
                type="text"
                value={storeSettings.currency}
                onChange={(e) => handleSettingsUpdate({ currency: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
            {settingsSaved && (
              <p className="text-xs font-medium text-[#0C3B59]">Cambios guardados.</p>
            )}
          </div>
        )}

        {/* AGENTES */}
        {activeTool === 'agentes' && (
          <div className="space-y-3 rounded-xl border border-[#1C1C1C] bg-white p-4 shadow-2xs">
            <p className="text-sm text-[#52525B]">
              Personaliza el estilo con el que Wopy responde en tu tienda de ropa.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['cercano', 'profesional', 'breve'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => handleSettingsUpdate({ assistantTone: tone })}
                  className={`rounded-xl px-3 py-2.5 text-xs font-semibold capitalize transition-colors ${
                    storeSettings.assistantTone === tone
                      ? 'bg-[#140A1E] text-white'
                      : 'bg-[#F3F2F6] text-[#18181B] hover:bg-[#EAE8F0]'
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CONOCIMIENTO */}
        {activeTool === 'conocimiento' && (
          <div className="space-y-3 rounded-xl border border-[#1C1C1C] bg-white p-4 shadow-2xs">
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Política de envíos
              </label>
              <textarea
                rows={3}
                value={storeSettings.shippingPolicy}
                onChange={(e) =>
                  handleSettingsUpdate({ shippingPolicy: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Cambios y devoluciones
              </label>
              <textarea
                rows={3}
                value={storeSettings.returnPolicy}
                onChange={(e) =>
                  handleSettingsUpdate({ returnPolicy: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {/* CAMPAÑAS */}
        {activeTool === 'campanas' && (
          <div className="space-y-3 rounded-xl border border-[#1C1C1C] bg-white p-4 shadow-2xs">
            <label className="block text-xs font-semibold text-[#52525B]">
              Mensaje promocional para tus clientes ({customers.length} registrados)
            </label>
            <textarea
              rows={4}
              value={campaignDraft}
              onChange={(e) => setCampaignDraft(e.target.value)}
              className="w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() =>
                onBackToChat(
                  `Mejora este mensaje promocional para enviar por WhatsApp a mis clientas: "${campaignDraft}"`
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#140A1E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#231433]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Mejorar texto con Wopy</span>
            </button>
          </div>
        )}

        {/* CANALES */}
        {activeTool === 'canales' && (
          <div className="space-y-3 rounded-xl border border-[#1C1C1C] bg-white p-4 shadow-2xs">
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                WhatsApp de la tienda
              </label>
              <input
                type="text"
                value={storeSettings.whatsappHandle}
                onChange={(e) =>
                  handleSettingsUpdate({ whatsappHandle: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#52525B]">
                Instagram
              </label>
              <input
                type="text"
                value={storeSettings.instagramHandle}
                onChange={(e) =>
                  handleSettingsUpdate({ instagramHandle: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
