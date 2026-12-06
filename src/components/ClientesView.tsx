import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Menu, Plus, Search, X } from 'lucide-react';
import type {
  Customer,
  CustomerGender,
  CustomerStatus,
  CustomerTrustLevel,
} from '../types/wopy';
import {
  HEADER_ICON_BUTTON_CLASS,
  MAIN_CARD_BORDER_CLASS,
} from '../utils/cardStyles';
import {
  type CreateCustomerInput,
  filterCustomersAdvanced,
  formatCustomersCountLabel,
  getCustomerFilterCounts,
  normalizeCustomer,
} from '../utils/customerLogic';
import {
  getCustomerStatusBadgeClasses,
  getCustomerTrustBadgeClasses,
} from './CustomerBadges';
import { WopySelect, type WopySelectOption } from './WopySelect';

interface ClientesViewProps {
  customers: Customer[];
  onOpenMenu: () => void;
  onSelectCustomer: (customer: Customer) => void;
  onCreateCustomer: (input: CreateCustomerInput) => Promise<void> | void;
}

type ActiveFilterDropdown = 'gender' | 'status' | 'trust' | null;

const GENDER_OPTIONS: Array<'Todos' | CustomerGender> = [
  'Todos',
  'Femenino',
  'Masculino',
  'Otro',
];

const STATUS_OPTIONS: Array<'Todos' | CustomerStatus> = [
  'Todos',
  'Nuevo cliente',
  'Al día',
  'Deudor',
  'En mora',
];

const TRUST_OPTIONS: Array<'Todas' | CustomerTrustLevel> = [
  'Todas',
  'Alta',
  'Moderada',
  'Baja',
  'Sin historial',
];

const MODAL_STATUS_OPTIONS: Array<WopySelectOption<CustomerStatus>> = [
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

const MODAL_TRUST_OPTIONS: Array<WopySelectOption<CustomerTrustLevel>> = [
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

const MODAL_GENDER_OPTIONS: Array<WopySelectOption<CustomerGender>> = [
  { value: 'Femenino', label: 'Femenino' },
  { value: 'Masculino', label: 'Masculino' },
  { value: 'Otro', label: 'Otro' },
];

export const ClientesView: React.FC<ClientesViewProps> = ({
  customers,
  onOpenMenu,
  onSelectCustomer,
  onCreateCustomer,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'Todos' | CustomerGender>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | CustomerStatus>('Todos');
  const [trustFilter, setTrustFilter] = useState<'Todas' | CustomerTrustLevel>('Todas');
  const [openDropdown, setOpenDropdown] = useState<ActiveFilterDropdown>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('');
  const [newStatus, setNewStatus] = useState<CustomerStatus>('Nuevo cliente');
  const [newTrust, setNewTrust] = useState<CustomerTrustLevel>('Sin historial');
  const [newGender, setNewGender] = useState<CustomerGender>('Femenino');
  const [newNotes, setNewNotes] = useState('');
  const [isSavingCreate, setIsSavingCreate] = useState(false);

  const filterAreaRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!isCreateOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsCreateOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCreateOpen]);

  const activeFilters = useMemo(
    () => ({
      query: searchQuery,
      gender: genderFilter,
      status: statusFilter,
      trustLevel: trustFilter,
    }),
    [searchQuery, genderFilter, statusFilter, trustFilter]
  );

  const filteredCustomers = useMemo(
    () => filterCustomersAdvanced(customers, activeFilters),
    [customers, activeFilters]
  );

  const filterCounts = useMemo(
    () => getCustomerFilterCounts(customers, activeFilters),
    [customers, activeFilters]
  );

  const handleOpenCreateModal = () => {
    setNewName('');
    setNewWhatsapp('');
    setNewStatus('Nuevo cliente');
    setNewTrust('Sin historial');
    setNewGender('Femenino');
    setNewNotes('');
    setIsCreateOpen(true);
  };

  const handleSubmitCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newName.trim() || isSavingCreate) return;
    setIsSavingCreate(true);
    try {
      await onCreateCustomer({
        name: newName.trim(),
        whatsapp: newWhatsapp.trim(),
        gender: newGender,
        notes: newNotes.trim(),
        status: newStatus,
        trustLevel: newTrust,
        badgeLabel: newStatus,
      });
      setIsCreateOpen(false);
    } finally {
      setIsSavingCreate(false);
    }
  };

  return (
    <div
      data-testid="view-clientes"
      className="relative flex h-full w-full flex-col bg-white text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-20 shrink-0 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm dark:bg-[#111115]/95">
        <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Abrir menú"
            data-testid="clientes-menu-button"
            className={HEADER_ICON_BUTTON_CLASS}
          >
            <Menu className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>

          <h1 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[18px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Clientes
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
              data-testid="clientes-search-input"
              className="w-full rounded-2xl border border-[#DFDCE6] bg-white py-3 pl-11 pr-4 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:placeholder:text-[#71717A] dark:focus:border-white/60 dark:focus:ring-white/12"
            />
          </div>

          {/* Horizontal Scrollable Filter Pills + External Popover Menu */}
          <div ref={filterAreaRef} className="relative mt-3">
            <div
              className="-mx-1 -my-1.5 flex items-center gap-2 overflow-x-auto px-1 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="group"
              aria-label="Filtros de clientes"
            >
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'gender' ? null : 'gender'))
                }
                aria-expanded={openDropdown === 'gender'}
                data-testid="filter-pill-gender"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'gender'
                    ? genderFilter !== 'Todos'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : genderFilter !== 'Todos'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>
                  {genderFilter === 'Todos' ? 'Todos los géneros' : genderFilter}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'gender' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'status' ? null : 'status'))
                }
                aria-expanded={openDropdown === 'status'}
                data-testid="filter-pill-status"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'status'
                    ? statusFilter !== 'Todos'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : statusFilter !== 'Todos'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>
                  {statusFilter === 'Todos' ? 'Todos los status' : statusFilter}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'status' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'trust' ? null : 'trust'))
                }
                aria-expanded={openDropdown === 'trust'}
                data-testid="filter-pill-trust"
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-[13px] font-medium transition-all focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:focus-visible:ring-white/12 ${
                  openDropdown === 'trust'
                    ? trustFilter !== 'Todas'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white ring-4 ring-[#EAE7F2] dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:ring-white/15'
                      : 'border-[#1C1C1C]/80 bg-white text-[#18181B] ring-4 ring-[#EAE7F2] dark:border-white/60 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:ring-white/12'
                    : trustFilter !== 'Todas'
                      ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'border-[#E5E3EA] bg-white text-[#18181B] hover:bg-[#FAF9FC] dark:border-white/15 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10'
                }`}
              >
                <span>
                  {trustFilter === 'Todas' ? 'Todas las confianzas' : trustFilter}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 opacity-80 transition-transform duration-150 ${
                    openDropdown === 'trust' ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2}
                />
              </button>
            </div>

            {/* Filter Dropdown Panel Rendered Outside overflow-x-auto */}
            {openDropdown && (
              <div
                role="listbox"
                data-testid={`filter-menu-${openDropdown}`}
                className={`absolute top-full z-30 mt-2 min-w-[232px] rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-[0_10px_28px_rgba(20,10,30,0.10)] dark:border-white/15 dark:bg-[#22222A] ${
                  openDropdown === 'gender'
                    ? 'left-0'
                    : openDropdown === 'status'
                      ? 'left-1/2 -translate-x-1/2'
                      : 'right-0'
                }`}
              >
                {openDropdown === 'gender' &&
                  GENDER_OPTIONS.map((opt) => {
                    const isSelected = genderFilter === opt;
                    const count = filterCounts.gender[opt];
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setGenderFilter(opt);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span>{opt === 'Todos' ? 'Todos los géneros' : opt}</span>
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

                {openDropdown === 'status' &&
                  STATUS_OPTIONS.map((opt) => {
                    const isSelected = statusFilter === opt;
                    const count = filterCounts.status[opt];
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setStatusFilter(opt);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span>{opt === 'Todos' ? 'Todos los status' : opt}</span>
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

                {openDropdown === 'trust' &&
                  TRUST_OPTIONS.map((opt) => {
                    const isSelected = trustFilter === opt;
                    const count = filterCounts.trustLevel[opt];
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setTrustFilter(opt);
                          setOpenDropdown(null);
                        }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition-colors ${
                          isSelected
                            ? 'bg-[#F3F2F6] font-semibold text-[#18181B] dark:bg-white/14 dark:text-[#F4F4F5]'
                            : 'font-medium text-[#18181B] hover:bg-[#F8F7FA] dark:text-[#F4F4F5] dark:hover:bg-white/8'
                        }`}
                      >
                        <span>{opt === 'Todas' ? 'Todas las confianzas' : opt}</span>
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
              </div>
            )}
          </div>

          {/* Registered Customers Section */}
          <section className="mt-4" aria-label="Listado de clientes">
            <p
              data-testid="clientes-count-label"
              className="mb-3 text-[13px] font-medium text-[#71717A] dark:text-[#A1A1AA]"
            >
              {formatCustomersCountLabel(filteredCustomers.length)}
            </p>

            {filteredCustomers.length === 0 ? (
              <div
                data-testid="clientes-empty-state"
                className="rounded-2xl border border-dashed border-[#DFDCE6] px-4 py-8 text-center dark:border-white/15"
              >
                <p className="text-sm font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {customers.length === 0
                    ? 'Aún no tienes clientes registrados.'
                    : 'No se encontraron clientes con esos filtros.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5" data-testid="clientes-list">
                {filteredCustomers.map((rawCustomer) => {
                  const customer = normalizeCustomer(rawCustomer);
                  const status = customer.status ?? 'Nuevo cliente';
                  return (
                    <li key={customer.id}>
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(customer)}
                        data-testid={`customer-card-${customer.id}`}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#FAF9FC] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#19191F] dark:hover:bg-white/8`}
                      >
                        <span className="min-w-0 truncate text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {customer.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      {/* Fixed Bottom CTA */}
      <div className="pointer-events-none sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 dark:from-[#111115] dark:via-[#111115]/95">
        <div className="mx-auto w-full max-w-2xl">
          <button
            type="button"
            onClick={handleOpenCreateModal}
            data-testid="register-customer-button"
            className="pointer-events-auto flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1C1C] px-5 py-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
          >
            <span>Registrar nuevo cliente</span>
            <Plus className="h-5 w-5 shrink-0" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Create New Customer Full-Screen Modal */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-white pt-[env(safe-area-inset-top)] dark:bg-[#19191F]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-customer-title"
          data-testid="create-customer-modal"
        >
          <header className="shrink-0">
            <div className="relative mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-3 sm:px-5">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Cerrar"
                data-testid="close-create-customer-button"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </button>

              <h2
                id="create-customer-title"
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]"
              >
                Registrar nuevo cliente
              </h2>

              <div className="h-10 w-10" aria-hidden="true" />
            </div>
          </header>

          <form
            onSubmit={handleSubmitCreate}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
              <div className="mx-auto w-full max-w-2xl space-y-4">
                <div>
                  <label
                    htmlFor="new-customer-name"
                    className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Nombre
                  </label>
                  <input
                    id="new-customer-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ej: Andrea Pérez"
                    className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-customer-phone"
                    className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Teléfono
                  </label>
                  <input
                    id="new-customer-phone"
                    type="tel"
                    inputMode="numeric"
                    value={newWhatsapp}
                    onChange={(e) => setNewWhatsapp(e.target.value)}
                    placeholder="Ej: 04129579287"
                    className="w-full rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] tabular-nums placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <WopySelect
                    id="new-customer-status"
                    label="Status actual"
                    value={newStatus}
                    options={MODAL_STATUS_OPTIONS}
                    onChange={setNewStatus}
                    testIdPrefix="create-select-status"
                  />

                  <WopySelect
                    id="new-customer-trust"
                    label="Confianza actual"
                    value={newTrust}
                    options={MODAL_TRUST_OPTIONS}
                    onChange={setNewTrust}
                    testIdPrefix="create-select-trust"
                  />
                </div>

                <WopySelect
                  id="new-customer-gender"
                  label="Género"
                  value={newGender}
                  options={MODAL_GENDER_OPTIONS}
                  onChange={setNewGender}
                  testIdPrefix="create-select-gender"
                />

                <div>
                  <label
                    htmlFor="new-customer-notes"
                    className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
                  >
                    Notas (opcional)
                  </label>
                  <textarea
                    id="new-customer-notes"
                    rows={3}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Escribe notas o preferencias del cliente..."
                    className="w-full resize-none rounded-2xl border border-[#71717A]/70 bg-white px-3.5 py-3 text-[15px] text-[#18181B] placeholder:text-[#9A96A3] transition-all focus:border-[#1C1C1C]/80 focus:ring-4 focus:ring-[#EAE7F2] focus:outline-none dark:border-white/25 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:border-white/60 dark:focus:ring-white/12"
                  />
                </div>
              </div>
            </div>

            <div className="shrink-0 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 dark:bg-[#19191F]">
              <div className="mx-auto grid w-full max-w-2xl grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSavingCreate}
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-2xl border border-[#1C1C1C] bg-white py-3.5 text-[15px] font-semibold text-[#18181B] transition-colors hover:bg-[#FAF9FC] disabled:opacity-50 dark:border-white/30 dark:bg-transparent dark:text-[#F4F4F5]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim() || isSavingCreate}
                  data-testid="save-new-customer-button"
                  className={`rounded-2xl py-3.5 text-[15px] font-semibold transition-colors ${
                    newName.trim() && !isSavingCreate
                      ? 'bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                      : 'cursor-not-allowed bg-gray-100 text-gray-400 dark:bg-white/8 dark:text-white/30'
                  }`}
                >
                  {isSavingCreate ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
