import React from 'react';
import type {
  CustomerPurchaseItem,
  CustomerStatus,
  CustomerTrustLevel,
} from '../types/wopy';

export function getCustomerStatusBadgeClasses(status: CustomerStatus): string {
  switch (status) {
    case 'Nuevo cliente':
      return 'bg-[#ECEEF2] text-[#4B5563] dark:bg-white/15 dark:text-[#D4D4D8]';
    case 'En mora':
      return 'bg-[#F7B8BE] text-[#5D171F] dark:bg-[#5B2129] dark:text-[#FECACA]';
    case 'Deudor':
      return 'bg-[#F7E89E] text-[#57450C] dark:bg-[#4A3B12] dark:text-[#FDE68A]';
    case 'Al día':
      return 'bg-[#CBEFD2] text-[#174B27] dark:bg-[#194028] dark:text-[#BBF7D0]';
  }
}

export function getCustomerTrustBadgeClasses(trust: CustomerTrustLevel): string {
  switch (trust) {
    case 'Alta':
      return 'bg-[#CBEFD2] text-[#174B27] dark:bg-[#194028] dark:text-[#BBF7D0]';
    case 'Moderada':
      return 'bg-[#DFF0AD] text-[#3C4F13] dark:bg-[#2F3E18] dark:text-[#D9F99D]';
    case 'Baja':
      return 'bg-[#F7B8BE] text-[#5D171F] dark:bg-[#5B2129] dark:text-[#FECACA]';
    case 'Sin historial':
      return 'bg-[#EFEFEF] text-[#52525B] dark:bg-white/15 dark:text-[#D4D4D8]';
  }
}

export function getPurchaseStatusBadgeClasses(
  tone: CustomerPurchaseItem['statusTone']
): string {
  switch (tone) {
    case 'pink':
      return 'bg-[#F7B8BE] text-[#5D171F] dark:bg-[#5B2129] dark:text-[#FECACA]';
    case 'amber':
      return 'bg-[#F7E89E] text-[#57450C] dark:bg-[#4A3B12] dark:text-[#FDE68A]';
    case 'green':
      return 'bg-[#CBEFD2] text-[#174B27] dark:bg-[#194028] dark:text-[#BBF7D0]';
  }
}

import { CategoryIcon } from './CategoryIcon';

export const PurchaseCategoryIcon: React.FC<{
  type: CustomerPurchaseItem['iconType'];
}> = ({ type }) => <CategoryIcon kind={type} className="h-[19px] w-[19px]" />;
