export type ToolId =
  | 'chat'
  | 'libreta'
  | 'clientes'
  | 'inventario'
  | 'tienda'
  | 'agentes'
  | 'conocimiento'
  | 'campanas'
  | 'canales';

export interface ToolDefinition {
  id: ToolId;
  label: string;
  lockedPinned?: boolean;
}

export type CustomerGender = 'Femenino' | 'Masculino' | 'Otro';
export type CustomerStatus = 'Nuevo cliente' | 'Al día' | 'Deudor' | 'En mora';
export type CustomerTrustLevel = 'Alta' | 'Moderada' | 'Baja' | 'Sin historial';

export type CategoryIconKind =
  | 'shoe'
  | 'shirt'
  | 'pants'
  | 'hat'
  | 'perfume'
  | 'watch'
  | 'bag'
  | 'tag';

export interface CustomerPurchaseItem {
  id: string;
  dateGroup: string;
  itemName: string;
  amountUsd: number;
  statusLabel: string;
  statusTone: 'pink' | 'green' | 'amber';
  iconType: CategoryIconKind | 'hanger';
}

export interface CustomerActivityEvent {
  id: string;
  kind: 'created' | 'purchase' | 'debt' | 'payment' | 'updated';
  description: string;
  amountUsd?: number;
  timestampLabel: string;
}

export interface Customer {
  id: string;
  name: string;
  whatsapp: string;
  badgeLabel: string;
  preferredSize?: string;
  notes?: string;
  gender?: CustomerGender;
  status?: CustomerStatus;
  trustLevel?: CustomerTrustLevel;
  overdueDays?: number;
  purchases?: CustomerPurchaseItem[];
  activityLog?: CustomerActivityEvent[];
  createdAt: string;
  updatedAt: string;
}


export interface NoteItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
}

export type InventoryStockFilter =
  | 'all'
  | 'available'
  | 'low'
  | 'out_of_stock'
  | 'preorder';

export type InventorySortOption =
  | 'recent'
  | 'lowest_stock'
  | 'highest_price'
  | 'lowest_price';

export interface CategoryItem {
  id: string;
  name: string;
  iconKey: CategoryIconKind;
  createdAt?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  categoryId?: string;
  iconKey?: CategoryIconKind;
  price: number;
  sizes: string;
  stock: number;
  isPreorder?: boolean;
  imageUrl?: string;
  createdAt?: string;
}

export interface StoreSettings {
  storeName: string;
  hours: string;
  currency: string;
  whatsappHandle: string;
  instagramHandle: string;
  assistantTone: 'cercano' | 'profesional' | 'breve';
  shippingPolicy: string;
  returnPolicy: string;
}

export type ChatActionType =
  | 'customer_created'
  | 'customer_updated'
  | 'debt_created'
  | 'debt_updated'
  | 'account_status'
  | 'pending_debts_summary'
  | 'client_history'
  | 'inventory_checked';

export interface ChatDebtCardPayload {
  debtId?: string;
  clientId?: string;
  customerName: string;
  statusLabel: CustomerStatus;
  paidAmountUsd?: number;
  currentDebtUsd: number;
  paymentDateLabel?: string;
  dueDateLabel: string;
  productLabel: string;
}

export interface ChatPendingDebtEntry {
  debtId: string;
  clientId?: string;
  customerName: string;
  amountUsd: number;
  status: DebtStatus;
}

export interface ChatHistoryCardPayload {
  clientId: string;
  customerName: string;
  statusLabel: CustomerStatus;
  scoreLabel: string;
  trustLevel: CustomerTrustLevel;
}

export interface ChatAction {
  type: ChatActionType;
  customer?: Customer;
  caption?: string;
  afterText?: string;
  debtCard?: ChatDebtCardPayload;
  pendingDebts?: ChatPendingDebtEntry[];
  historyCard?: ChatHistoryCardPayload;
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachment?: ChatAttachment;
  actions?: ChatAction[];
  isError?: boolean;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  quote?: string;
  description?: string;
  timeAgo: string;
  isRead: boolean;
  kind?: 'payment' | 'customer';
  customerId?: string;
  createdAt: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface NotificationPreferences {
  dailyCollectionReminders: boolean;
  paymentAlerts: boolean;
}

export type DebtStatus = 'overdue' | 'pending';

export interface DebtLineItem {
  productId?: string;
  name: string;
  quantity: number;
  priceUsd?: number;
  iconKey?: CategoryIconKind;
  category?: string;
}

export interface DebtItem {
  id: string;
  clientId?: string;
  customerName: string;
  amountUsd: number;
  initialAmountUsd?: number;
  paidAmountUsd?: number;
  lastPaymentDateLabel?: string;
  dueDateLabel: string;
  dueDateRaw?: string | null;
  status: DebtStatus;
  overdueDays?: number;
  isArchived?: boolean;
  items?: DebtLineItem[];
  createdAt: string;
}
