import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClockAlert,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type {
  Customer,
  CustomerActivityEvent,
  CustomerGender,
  CustomerPurchaseItem,
  CustomerStatus,
  CustomerTrustLevel,
  DebtItem,
  ProductItem,
} from '../types/wopy';
import { MAIN_CARD_BORDER_CLASS } from '../utils/cardStyles';
import {
  type UpdateCustomerInput,
  getCustomerDebtSummary,
  normalizeCustomer,
} from '../utils/customerLogic';
import {
  BCV_API_URL,
  type CreateDebtInput,
  convertUsdToVes,
  formatDebtAmount,
  formatVesAmount,
  parseBcvApiResponse,
} from '../utils/debtLogic';
import { loadCachedBcvRate, saveCachedBcvRate } from '../utils/storage';
import {
  PurchaseCategoryIcon,
  getCustomerStatusBadgeClasses,
  getCustomerTrustBadgeClasses,
  getPurchaseStatusBadgeClasses,
} from './CustomerBadges';
import { RegisterDebtSheet } from './RegisterDebtSheet';
import { WopySelect, type WopySelectOption } from './WopySelect';

interface CustomerDetailViewProps {
  customer: Customer;
  allCustomers: Customer[];
  debts: DebtItem[];
  products: ProductItem[];
  onBack: () => void;
  onUpdateCustomer: (
    customerId: string,
    updates: UpdateCustomerInput
  ) => Promise<void> | void;
  onDeleteCustomer: (customerId: string) => Promise<void> | void;
  onAddDebt: (input: CreateDebtInput) => Promise<void> | void;
}

type DetailTab = 'datos' | 'compras' | 'registro';

const STATUS_OPTIONS: Array<WopySelectOption<CustomerStatus>> = [
  {
    value: 'Nuevo cliente',
    label: 'Nuevo cliente',
    badgeClassName: getCustomerStatusBadgeClasses('Nuevo cliente'),
  },
  {
    value: 'Al día',
    label: 'Al día',
    badgeClassName: getCustomerStatusBadgeClasses('Al día'),
  },
  {
    value: 'Deudor',
    label: 'Deudor',
    badgeClassName: getCustomerStatusBadgeClasses('Deudor'),
  },
  {
    value: 'En mora',
    label: 'En mora',
    badgeClassName: getCustomerStatusBadgeClasses('En mora'),
  },
];

const TRUST_OPTIONS: Array<WopySelectOption<CustomerTrustLevel>> = [
  {
    value: 'Alta',
    label: 'Alta',
    badgeClassName: getCustomerTrustBadgeClasses('Alta'),
  },
  {
    value: 'Moderada',
    label: 'Moderada',
    badgeClassName: getCustomerTrustBadgeClasses('Moderada'),
  },
  {
    value: 'Baja',
    label: 'Baja',
    badgeClassName: getCustomerTrustBadgeClasses('Baja'),
  },
  {
    value: 'Sin historial',
    label: 'Sin historial',
    badgeClassName: getCustomerTrustBadgeClasses('Sin historial'),
  },
];

const GENDER_OPTIONS: Array<WopySelectOption<CustomerGender>> = [
  { value: 'Femenino', label: 'Femenino' },
  { value: 'Masculino', label: 'Masculino' },
  { value: 'Otro', label: 'Otro' },
];

export const CustomerDetailView: React.FC<CustomerDetailViewProps> = ({
  customer: rawCustomer,
  allCustomers,
  debts,
  products,
  onBack,
  onUpdateCustomer,
  onDeleteCustomer,
  onAddDebt,
}) => {
  const customer = useMemo(() => normalizeCustomer(rawCustomer), [rawCustomer]);

  const [activeTab, setActiveTab] = useState<DetailTab>('datos');
  const [bcvRate, setBcvRate] = useState<number>(() => loadCachedBcvRate());

  // Tab 1 form state
  const [draftName, setDraftName] = useState(customer.name);
  const [draftWhatsapp, setDraftWhatsapp] = useState(customer.whatsapp);
  const [draftStatus, setDraftStatus] = useState<CustomerStatus>(
    customer.status ?? 'Nuevo cliente'
  );
  const [draftTrust, setDraftTrust] = useState<CustomerTrustLevel>(
    customer.trustLevel ?? 'Sin historial'
  );
  const [draftGender, setDraftGender] = useState<CustomerGender>(
    customer.gender ?? 'Femenino'
  );
  const [draftNotes, setDraftNotes] = useState(customer.notes ?? '');

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isPurchaseSheetOpen, setIsPurchaseSheetOpen] = useState(false);
  const [isSavingDatos, setIsSavingDatos] = useState(false);

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftName(customer.name);
    setDraftWhatsapp(customer.whatsapp);
    setDraftStatus(customer.status ?? 'Nuevo cliente');
    setDraftTrust(customer.trustLevel ?? 'Sin historial');
    setDraftGender(customer.gender ?? 'Femenino');
    setDraftNotes(customer.notes ?? '');
  }, [
    customer.id,
    customer.name,
    customer.whatsapp,
    customer.status,
    customer.trustLevel,
    customer.gender,
    customer.notes,
  ]);

  useEffect(() => {
    const controller = new AbortController();
    const fetchRate = async () => {
      try {
        const res = await fetch(BCV_API_URL, { signal: controller.signal });
        if (!res.ok) return;
        const json: unknown = await res.json();
        const parsed = parseBcvApiResponse(json);
        if (parsed !== null) {
          setBcvRate(parsed);
          saveCachedBcvRate(parsed);
        }
      } catch {
        // Keep cached rate silently
      }
    };
    void fetchRate();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setIsMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const debtSummary = useMemo(
    () => getCustomerDebtSummary(customer, debts),
    [customer, debts]
  );

  const totalDebtVes = useMemo(
    () => convertUsdToVes(debtSummary.totalDebtUsd, bcvRate),
    [debtSummary.totalDebtUsd, bcvRate]
  );

  const subheaderBadgeLabel = useMemo(() => {
    if (debtSummary.status === 'En mora') {
      const days = Math.max(1, debtSummary.overdueDays ?? 1);
      return days === 1 ? '1 día en mora' : `${days} días en mora`;
    }
    return debtSummary.status;
  }, [debtSummary]);

  const isDirty = useMemo(() => {
    return (
      draftName.trim() !== customer.name.trim() ||
      draftWhatsapp.trim() !== (customer.whatsapp || '').trim() ||
      draftStatus !== (customer.status ?? 'Nuevo cliente') ||
      draftTrust !== (customer.trustLevel ?? 'Sin historial') ||
      draftGender !== (customer.gender ?? 'Femenino') ||
      draftNotes.trim() !== (customer.notes ?? '').trim()
    );
  }, [
    draftName,
    draftWhatsapp,
    draftStatus,
    draftTrust,
    draftGender,
    draftNotes,
    customer,
  ]);

  const canSaveDatos = isDirty && draftName.trim().length > 0 && !isSavingDatos;

  const handleSaveDatos = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSaveDatos) return;
    setIsSavingDatos(true);
    try {
      await onUpdateCustomer(customer.id, {
        name: draftName.trim(),
        whatsapp: draftWhatsapp.trim(),
        status: draftStatus,
        trustLevel: draftTrust,
        gender: draftGender,
        notes: draftNotes.trim(),
        badgeLabel: draftStatus,
      });
    } finally {
      setIsSavingDatos(false);
    }
  };

  const groupedPurchases = useMemo(() => {
    const purchases = customer.purchases ?? [];
    const groups: Array<{ dateGroup: string; items: CustomerPurchaseItem[] }> = [];
    for (const item of purchases) {
      const existingGroup = groups.find((g) => g.dateGroup === item.dateGroup);
      if (existingGroup) {
        existingGroup.items.push(item);
      } else {
        groups.push({ dateGroup: item.dateGroup, items: [item] });
      }
    }
    return groups;
  }, [customer.purchases]);

  const phoneDigits = useMemo(
    () => (customer.whatsapp || '').replace(/\D/g, ''),
    [customer.whatsapp]
  );

  const whatsappHref =
    phoneDigits.length >= 7
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
          `Hola ${customer.name}, te escribo de la tienda.`
        )}`
      : undefined;

  const handleSaveNewPurchase = async (input: CreateDebtInput) => {
    await onAddDebt(input);
    setIsPurchaseSheetOpen(false);
  };

  const renderActivityIcon = (kind: CustomerActivityEvent['kind']) => {
    switch (kind) {
      case 'created':
        return <UserPlus className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />;
      case 'purchase':
        return <ShoppingBag className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" />;
      case 'debt':
        return <ClockAlert className="h-4 w-4 text-[#9F1239] dark:text-[#FDA4AF]" />;
      case 'payment':
        return <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#86EFAC]" />;
      case 'updated':
        return <Pencil className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />;
    }
  };

  return (
    <div
      data-testid={`view-customer-detail-${customer.id}`}
      className="relative flex h-full w-full flex-col bg-white text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Top Bar: ← left, Client Name centered, ••• menu right */}
      <header className="sticky top-0 z-20 shrink-0 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm dark:bg-[#111115]/95">
        <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a clientes"
            data-testid="customer-detail-back-button"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-[21px] w-[21px]" strokeWidth={2} />
          </button>

          <h1
            data-testid="customer-detail-name"
            className="pointer-events-none absolute left-1/2 max-w-[60%] -translate-x-1/2 truncate text-[18px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
          >
            {customer.name}
          </h1>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen((prev) => !prev);
                setConfirmDelete(false);
              }}
              aria-label="Opciones del cliente"
              aria-expanded={isMenuOpen}
              data-testid="customer-detail-menu-button"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
            >
              <MoreHorizontal className="h-[21px] w-[21px]" strokeWidth={2} />
            </button>

            {isMenuOpen && (
              <div
                data-testid="customer-detail-actions-menu"
                className="absolute right-0 top-full z-30 mt-1 w-56 rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-lg dark:border-white/15 dark:bg-[#22222A]"
              >
                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] dark:text-[#F4F4F5] dark:hover:bg-white/10"
                  >
                    <MessageCircle className="h-4 w-4 text-[#16A34A]" />
                    <span>Escribir por WhatsApp</span>
                  </a>
                ) : (
                  <div className="px-3 py-2 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                    Agrega un teléfono para abrir WhatsApp
                  </div>
                )}

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    data-testid="customer-delete-trigger"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]/60 dark:text-[#FCA5A5] dark:hover:bg-white/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Eliminar cliente</span>
                  </button>
                ) : (
                  <div className="mt-1 space-y-1.5 rounded-xl bg-[#FEF2F2] p-2 dark:bg-[#3A1920]">
                    <p className="text-[12px] font-medium text-[#991B1B] dark:text-[#FECACA]">
                      ¿Eliminar a {customer.name}?
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="flex-1 rounded-lg bg-white px-2 py-1.5 text-[12px] font-medium text-[#18181B] dark:bg-white/10 dark:text-[#F4F4F5]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          onDeleteCustomer(customer.id);
                        }}
                        data-testid="customer-delete-confirm"
                        className="flex-1 rounded-lg bg-[#DC2626] px-2 py-1.5 text-[12px] font-semibold text-white"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-1 pb-28 sm:px-6">
        <div className="mx-auto w-full max-w-2xl">
          {/* Sub-header Summary: Left Dynamic Status Badge, Right Total Debt */}
          <div className="flex items-start justify-between gap-3 py-2">
            <span
              data-testid="customer-detail-status-badge"
              className={`inline-flex items-center rounded-full px-3 py-1 text-[12.5px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
                debtSummary.status
              )}`}
            >
              {subheaderBadgeLabel}
            </span>

            <div className="text-right">
              <p
                data-testid="customer-detail-debt-total"
                className="text-[14.5px] text-[#52525B] tabular-nums dark:text-[#A1A1AA]"
              >
                Deuda de{' '}
                <span className="font-bold text-[#18181B] dark:text-[#F4F4F5]">
                  ${formatDebtAmount(debtSummary.totalDebtUsd)}
                </span>
              </p>
              {debtSummary.totalDebtUsd > 0 && (
                <p className="mt-0.5 text-[11px] font-medium text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                  Ref. Bs. {formatVesAmount(totalDebtVes)}
                </p>
              )}
            </div>
          </div>

          {/* 3-Tab Segmented Control */}
          <div
            role="tablist"
            aria-label="Secciones del cliente"
            className="mt-2 grid grid-cols-3 gap-1 rounded-2xl bg-[#F3F2F6] p-1 dark:bg-white/8"
          >
            {(
              [
                { id: 'datos', label: 'Datos' },
                { id: 'compras', label: 'Compras' },
                { id: 'registro', label: 'Registro' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`customer-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl py-2 text-[13.5px] font-semibold focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                    isActive
                      ? 'bg-[#1C1C1C] text-white shadow-xs dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'text-[#52525B] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: DATOS */}
          {activeTab === 'datos' && (
            <form
              id="customer-datos-form"
              onSubmit={handleSaveDatos}
              noValidate
              data-testid="customer-panel-datos"
              className="mt-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="customer-edit-name"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  Nombre
                </label>
                <input
                  id="customer-edit-name"
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-edit-phone"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  Teléfono
                </label>
                <input
                  id="customer-edit-phone"
                  type="tel"
                  inputMode="numeric"
                  value={draftWhatsapp}
                  onChange={(e) => setDraftWhatsapp(e.target.value)}
                  placeholder="Ej: 04129579287"
                  className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] tabular-nums placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                />
              </div>

              {/* 2-Column Row: Status actual & Confianza actual */}
              <div className="grid grid-cols-2 gap-3">
                <WopySelect
                  id="customer-edit-status"
                  label="Status actual"
                  value={draftStatus}
                  options={STATUS_OPTIONS}
                  onChange={setDraftStatus}
                  testIdPrefix="select-status"
                />

                <WopySelect
                  id="customer-edit-trust"
                  label="Confianza actual"
                  value={draftTrust}
                  options={TRUST_OPTIONS}
                  onChange={setDraftTrust}
                  testIdPrefix="select-trust"
                />
              </div>

              {/* Género */}
              <WopySelect
                id="customer-edit-gender"
                label="Género"
                value={draftGender}
                options={GENDER_OPTIONS}
                onChange={setDraftGender}
                testIdPrefix="select-gender"
              />

              {/* Notas (opcional) */}
              <div>
                <label
                  htmlFor="customer-edit-notes"
                  className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                >
                  Notas (opcional)
                </label>
                <textarea
                  id="customer-edit-notes"
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Escribe notas o preferencias del cliente..."
                  className="w-full resize-none rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                />
              </div>
            </form>
          )}

          {/* TAB 2: COMPRAS */}
          {activeTab === 'compras' && (
            <div data-testid="customer-panel-compras" className="mt-5 space-y-5">
              {groupedPurchases.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-8 text-center dark:border-white/15">
                  <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    Aún no hay compras registradas para {customer.name}.
                  </p>
                </div>
              ) : (
                groupedPurchases.map((group) => (
                  <section key={group.dateGroup}>
                    <h2 className="mb-2.5 text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                      {group.dateGroup}
                    </h2>
                    <ul className="space-y-2.5">
                      {group.items.map((item) => (
                        <li
                          key={item.id}
                          data-testid={`purchase-card-${item.id}`}
                          className={`flex items-center justify-between gap-3 rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)] dark:bg-[#19191F]`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F3F7] text-[#18181B] dark:bg-white/10 dark:text-[#F4F4F5]">
                              <PurchaseCategoryIcon type={item.iconType} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[14.5px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                                {item.itemName}
                              </p>
                              <span
                                className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${getPurchaseStatusBadgeClasses(
                                  item.statusTone
                                )}`}
                              >
                                {item.statusLabel}
                              </span>
                            </div>
                          </div>

                          <span className="shrink-0 text-[15px] font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                            ${formatDebtAmount(item.amountUsd)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          )}

          {/* TAB 3: REGISTRO */}
          {activeTab === 'registro' && (
            <div data-testid="customer-panel-registro" className="mt-5">
              {(customer.activityLog ?? []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-8 text-center dark:border-white/15">
                  <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    Sin actividad registrada todavía.
                  </p>
                </div>
              ) : (
                <ol className="relative space-y-4 pl-4 before:absolute before:bottom-8 before:left-[15px] before:top-4 before:w-px before:bg-[#E5E3EA] dark:before:bg-white/15">
                  {(customer.activityLog ?? []).map((event) => (
                    <li
                      key={event.id}
                      data-testid={`activity-event-${event.id}`}
                      className="relative flex items-start gap-3 pl-5"
                    >
                      <span className="absolute left-[-16px] top-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E3EA] bg-white dark:border-white/15 dark:bg-[#19191F]">
                        {renderActivityIcon(event.kind)}
                      </span>
                      <div className={`min-w-0 flex-1 rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-3.5 py-2.5 dark:bg-[#19191F]`}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[14px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                            {event.description}
                          </p>
                          {typeof event.amountUsd === 'number' &&
                            event.amountUsd > 0 && (
                              <span className="shrink-0 text-[13.5px] font-bold text-[#18181B] tabular-nums dark:text-[#F4F4F5]">
                                ${formatDebtAmount(event.amountUsd)}
                              </span>
                            )}
                        </div>
                        <p className="mt-1 text-[12px] text-[#71717A] dark:text-[#A1A1AA]">
                          {event.timestampLabel}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Fixed Bottom Action Button (Contextual by Active Tab) */}
      {activeTab === 'datos' && (
        <div className="pointer-events-none sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 dark:from-[#111115] dark:via-[#111115]/95">
          <div className="mx-auto w-full max-w-2xl">
            <button
              type="submit"
              form="customer-datos-form"
              disabled={!canSaveDatos}
              data-testid="save-customer-changes-button"
              className={`pointer-events-auto flex w-full items-center justify-center rounded-2xl px-5 py-4 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                canSaveDatos
                  ? 'bg-[#1C1C1C] text-white shadow-sm hover:bg-[#2B2B2B] active:bg-[#111111] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white'
                  : 'cursor-not-allowed bg-[#D4D4D8] text-[#71717A] dark:bg-white/10 dark:text-white/30'
              }`}
            >
              {isSavingDatos ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'compras' && (
        <div className="pointer-events-none sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 dark:from-[#111115] dark:via-[#111115]/95">
          <div className="mx-auto w-full max-w-2xl">
            <button
              type="button"
              onClick={() => setIsPurchaseSheetOpen(true)}
              data-testid="register-purchase-button"
              className="pointer-events-auto flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1C1C] px-5 py-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
            >
              <span>Registrar nueva compra</span>
              <Plus className="h-5 w-5 shrink-0" strokeWidth={2} />
            </button>
          </div>
        </div>
      )}

      <RegisterDebtSheet
        isOpen={isPurchaseSheetOpen}
        bcvRate={bcvRate}
        customers={allCustomers}
        debts={debts}
        products={products}
        initialCustomerName={customer.name}
        onClose={() => setIsPurchaseSheetOpen(false)}
        onSave={handleSaveNewPurchase}
      />
    </div>
  );
};
