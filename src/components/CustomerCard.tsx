import React from 'react';
import { ArrowUpRight, Users } from 'lucide-react';
import type { Customer } from '../types/wopy';
import { getCustomerStatusBadgeClasses } from './CustomerBadges';

interface CustomerCardProps {
  customer: Customer;
  onOpen: (customer: Customer) => void;
}

export const CustomerCard: React.FC<CustomerCardProps> = ({ customer, onOpen }) => {
  const status = customer.status ?? 'Nuevo cliente';
  const badgeText =
    status === 'Nuevo cliente' ? 'Cliente nuevo' : customer.badgeLabel || status;

  return (
    <button
      type="button"
      onClick={() => onOpen(customer)}
      aria-label={`Abrir ficha de ${customer.name}`}
      data-testid="customer-action-card"
      className="group mt-3 w-full max-w-[340px] rounded-2xl border-[1px] border-[#1C1C1C] bg-white px-4 py-3.5 text-left shadow-2xs transition-colors hover:border-[#1C1C1C] hover:bg-[#FAFAFB] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:border-white/30 dark:hover:bg-white/6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#52525B] dark:text-[#A1A1AA]">
          <Users className="h-3.5 w-3.5 text-[#3F3F46] dark:text-[#D4D4D8]" strokeWidth={1.9} />
          <span>Nuevo cliente</span>
        </span>
        <ArrowUpRight
          className="h-4 w-4 text-[#18181B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#F4F4F5]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="truncate text-[18px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {customer.name}
        </span>
        <span
          className={`shrink-0 rounded-full px-3 py-0.5 text-[12px] font-medium whitespace-nowrap ${getCustomerStatusBadgeClasses(
            status
          )}`}
        >
          {badgeText}
        </span>
      </div>

      {customer.whatsapp && (
        <div className="mt-1.5 text-[12.5px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
          WhatsApp: {customer.whatsapp}
        </div>
      )}
    </button>
  );
};
