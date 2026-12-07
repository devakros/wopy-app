export type ToolId =
  | 'chat'
  | 'libreta'
  | 'clientes'
  | 'inventario'
  | 'notas'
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

export interface ChecklistNoteItem {
  id: string;
  groupId: string;
  text: string;
  isCompleted: boolean;
  position: number;
  createdAt: string;
}

export interface NoteGroup {
  id: string;
  title: string;
  position: number;
  createdAt: string;
  items: ChecklistNoteItem[];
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
  | 'inventory_checked'
  | 'collection_reminder'
  | 'debtors_ranking'
  | 'inventory_stock_detail'
  | 'bulk_price_preview'
  | 'sale_completed'
  | 'daily_financial_report'
  | 'critical_stock_alert'
  | 'note_items_added';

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

export interface ChatCollectionReminderPayload {
  clientId: string;
  customerName: string;
  phoneDigits?: string;
  statusLabel: CustomerStatus;
  trustLevel: CustomerTrustLevel;
  debtUsd: number;
  vesAmount: number;
  bcvRate: number;
  dueDateLabel: string;
  overdueDays?: number;
  productSummary?: string;
  toneLabel: string;
  message: string;
  whatsappUrl: string;
}

export interface ChatDebtorRankingEntry {
  rank: number;
  clientId?: string;
  customerName: string;
  totalDebtUsd: number;
  totalDebtVes: number;
  status: DebtStatus;
  overdueDays?: number;
  debtsCount: number;
  dueDateLabel: string;
}

export interface ChatDebtorsRankingPayload {
  title: string;
  totalPendingUsd: number;
  totalPendingVes: number;
  bcvRate: number;
  entries: ChatDebtorRankingEntry[];
}

export interface ChatInventoryItemSummary {
  id: string;
  name: string;
  category: string;
  sizes: string;
  stock: number;
  priceUsd: number;
  priceVes: number;
  isPreorder: boolean;
  stockStatusLabel: 'Disponible' | 'Stock bajo' | 'Agotado' | 'Pre-orden';
}

export interface ChatInventoryStockPayload {
  query: string;
  bcvRate: number;
  totalUnits: number;
  items: ChatInventoryItemSummary[];
}

export interface ChatBulkPriceUpdateEntry {
  productId: string;
  name: string;
  category: string;
  oldPriceUsd: number;
  newPriceUsd: number;
  oldPriceVes: number;
  newPriceVes: number;
}

export interface ChatBulkPricePreviewPayload {
  previewId: string;
  queryLabel: string;
  adjustmentLabel: string;
  bcvRate: number;
  updates: ChatBulkPriceUpdateEntry[];
  initialStatus?: 'pending' | 'applied' | 'cancelled';
}

export interface ChatSaleCompletedItem {
  productId?: string;
  name: string;
  quantity: number;
  unitPriceUsd: number;
  subtotalUsd: number;
  remainingStock?: number;
}

export interface ChatSaleCompletedPayload {
  clientId: string;
  customerName: string;
  isNewClient: boolean;
  statusLabel: CustomerStatus;
  trustLevel: CustomerTrustLevel;
  totalUsd: number;
  totalVes: number;
  bcvRate: number;
  items: ChatSaleCompletedItem[];
  paymentLabel: string;
  dateLabel: string;
}

export interface ChatDailyFinancialReportPayload {
  dateLabel: string;
  bcvRate: number;
  cashSalesUsd: number;
  cashSalesCount: number;
  collectionsPaidUsd: number;
  collectionsCount: number;
  totalIncomeUsd: number;
  totalIncomeVes: number;
  newCreditUsd: number;
  newCreditCount: number;
  pendingReceivablesUsd: number;
  pendingReceivablesVes: number;
  overdueReceivablesUsd: number;
  overdueDebtorsCount: number;
  activeDebtorsCount: number;
}

export interface ChatCriticalStockItem {
  productId: string;
  name: string;
  category: string;
  sizes: string;
  stock: number;
  suggestedOrderQty: number;
  unitPriceUsd: number;
}

export interface ChatCriticalStockAlertPayload {
  threshold: number;
  bcvRate: number;
  storeName: string;
  items: ChatCriticalStockItem[];
  supplierOrderText: string;
  supplierWhatsappUrl: string;
}

export interface ChatNoteItemsAddedPayload {
  groupId: string;
  groupTitle: string;
  createdGroup: boolean;
  addedItems: Array<{
    id: string;
    text: string;
  }>;
  completedCount: number;
  totalCount: number;
}

export interface ChatAction {
  type: ChatActionType;
  customer?: Customer;
  caption?: string;
  afterText?: string;
  debtCard?: ChatDebtCardPayload;
  pendingDebts?: ChatPendingDebtEntry[];
  historyCard?: ChatHistoryCardPayload;
  collectionReminder?: ChatCollectionReminderPayload;
  debtorsRanking?: ChatDebtorsRankingPayload;
  inventoryDetail?: ChatInventoryStockPayload;
  bulkPricePreview?: ChatBulkPricePreviewPayload;
  saleCompleted?: ChatSaleCompletedPayload;
  dailyFinancialReport?: ChatDailyFinancialReportPayload;
  criticalStockAlert?: ChatCriticalStockAlertPayload;
  noteItemsAdded?: ChatNoteItemsAddedPayload;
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
