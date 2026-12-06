import React, { useEffect, useState } from 'react';
import { MessageCircle, Trash2, X } from 'lucide-react';
import type { Customer } from '../types/wopy';

interface CustomerDetailModalProps {
  customer: Customer | null;
  isCreating?: boolean;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    name: string;
    whatsapp: string;
    badgeLabel: string;
    preferredSize: string;
    notes: string;
  }) => void;
  onDelete?: (customerId: string) => void;
}

const BADGE_PRESETS = ['Cliente nuevo', 'Cliente frecuente', 'VIP'];

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  customer,
  isCreating = false,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [badgeLabel, setBadgeLabel] = useState('Cliente nuevo');
  const [preferredSize, setPreferredSize] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (customer) {
      setName(customer.name);
      setWhatsapp(customer.whatsapp || '');
      setBadgeLabel(customer.badgeLabel || 'Cliente nuevo');
      setPreferredSize(customer.preferredSize || '');
      setNotes(customer.notes || '');
      setConfirmDelete(false);
      setError('');
    } else if (isCreating) {
      setName('');
      setWhatsapp('');
      setBadgeLabel('Cliente nuevo');
      setPreferredSize('');
      setNotes('');
      setConfirmDelete(false);
      setError('');
    }
  }, [customer, isCreating]);

  if (!customer && !isCreating) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    onSave({
      id: customer?.id,
      name: name.trim(),
      whatsapp: whatsapp.trim(),
      badgeLabel: badgeLabel.trim() || 'Cliente nuevo',
      preferredSize: preferredSize.trim(),
      notes: notes.trim(),
    });
  };

  const cleanWaDigits = whatsapp.replace(/\D/g, '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E4E2EA] sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 id="customer-modal-title" className="text-lg font-bold text-[#18181B]">
            {isCreating ? 'Nuevo cliente' : 'Ficha de cliente'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha de cliente"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#52525B] hover:bg-[#F3F2F6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="customer-name-input"
              className="block text-xs font-semibold text-[#52525B]"
            >
              Nombre
            </label>
            <input
              id="customer-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ej. Verónica"
              className="mt-1.5 w-full rounded-xl border border-[#E4E2EA] bg-[#FAF9FC] px-3.5 py-2.5 text-sm text-[#18181B] focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
            />
            {error && <p className="mt-1 text-xs text-[#B91C1C]">{error}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="customer-wa-input"
                className="block text-xs font-semibold text-[#52525B]"
              >
                WhatsApp
              </label>
              {cleanWaDigits.length >= 7 && (
                <a
                  href={`https://wa.me/${cleanWaDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0C3B59] hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Abrir chat</span>
                </a>
              )}
            </div>
            <input
              id="customer-wa-input"
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="Ej. 04129579287"
              className="mt-1.5 w-full rounded-xl border border-[#E4E2EA] bg-[#FAF9FC] px-3.5 py-2.5 text-sm text-[#18181B] tabular-nums focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#52525B]">
              Estado
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {BADGE_PRESETS.map((preset) => {
                const active = badgeLabel === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBadgeLabel(preset)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#89D0F8] text-[#0C3B59]'
                        : 'bg-[#F3F2F6] text-[#52525B] hover:bg-[#E9E7EE]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="customer-size-input"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Talla
              </label>
              <input
                id="customer-size-input"
                type="text"
                value={preferredSize}
                onChange={(e) => setPreferredSize(e.target.value)}
                placeholder="Ej. M, 38"
                className="mt-1.5 w-full rounded-xl border border-[#E4E2EA] bg-[#FAF9FC] px-3.5 py-2.5 text-sm text-[#18181B] focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="customer-notes-input"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Notas de estilo
              </label>
              <input
                id="customer-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Colores o prendas favoritas"
                className="mt-1.5 w-full rounded-xl border border-[#E4E2EA] bg-[#FAF9FC] px-3.5 py-2.5 text-sm text-[#18181B] focus:border-[#7C5CFC] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {!isCreating && customer && onDelete ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={() => onDelete(customer.id)}
                  className="rounded-xl bg-[#DC2626] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                >
                  Confirmar eliminación
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label={`Eliminar a ${customer.name}`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Eliminar</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#52525B] hover:bg-[#F3F2F6]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#140A1E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#231433]"
              >
                Guardar
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
