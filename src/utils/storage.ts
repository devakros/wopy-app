import type {
  AppNotification,
  Customer,
  DebtItem,
  NoteItem,
  NotificationPreferences,
  ProductItem,
  StoreSettings,
  ThemePreference,
  ToolId,
} from '../types/wopy';
import { DEFAULT_DEMO_CUSTOMERS, normalizeCustomer } from './customerLogic';
import { DEFAULT_DEMO_DEBTS, FALLBACK_BCV_RATE } from './debtLogic';
import { DEFAULT_PINNED_IDS, normalizePinnedIds } from './drawerLogic';
import { DEFAULT_DEMO_NOTIFICATIONS } from './notificationLogic';
import { DEFAULT_INVENTORY_PRODUCTS } from './inventoryLogic';
import { DEFAULT_NOTIFICATION_PREFERENCES, DEFAULT_THEME_PREFERENCE, normalizeNotificationPreferences, normalizeThemePreference } from './themeLogic';

const CUSTOMERS_STORAGE_KEY = 'wopy_customers_v1';
const USER_NAME_STORAGE_KEY = 'wopy_user_name_v1';
const PINNED_TOOLS_STORAGE_KEY = 'wopy_pinned_tools_v1';
const NOTES_STORAGE_KEY = 'wopy_notes_v1';
const PRODUCTS_STORAGE_KEY = 'wopy_products_v2';
const INVENTORY_CATEGORIES_STORAGE_KEY = 'wopy_inventory_categories_v1';
const STORE_SETTINGS_KEY = 'wopy_store_settings_v1';
const NOTIFICATIONS_STORAGE_KEY = 'wopy_notifications_v1';
const THEME_STORAGE_KEY = 'wopy_theme_v1';
const NOTIFICATION_PREFS_STORAGE_KEY = 'wopy_notification_prefs_v1';
const DEBTS_STORAGE_KEY = 'wopy_debts_v1';
const BCV_RATE_STORAGE_KEY = 'wopy_bcv_rate_v1';

export const DEFAULT_USER_NAME = 'Monica Salas';

export const DEFAULT_PRODUCTS: ProductItem[] = DEFAULT_INVENTORY_PRODUCTS;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Boutique Monica',
  hours: 'Lun a Sáb · 9:30 am – 7:00 pm',
  currency: 'USD ($)',
  whatsappHandle: '+58 412 000 0000',
  instagramHandle: '@boutiquemonica',
  assistantTone: 'cercano',
  shippingPolicy: 'Envíos el mismo día en la ciudad y envíos nacionales en 24–48h.',
  returnPolicy: 'Cambios de talla dentro de los 7 días con etiqueta intacta.',
};

export function loadCustomers(): Customer[] {
  try {
    const raw = window.localStorage.getItem(CUSTOMERS_STORAGE_KEY);
    if (raw === null) return [...DEFAULT_DEMO_CUSTOMERS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_DEMO_CUSTOMERS];
    return parsed
      .filter(
        (item): item is Customer =>
          Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
      )
      .map(normalizeCustomer);
  } catch {
    return [...DEFAULT_DEMO_CUSTOMERS];
  }
}

export function saveCustomers(customers: Customer[]): void {
  try {
    window.localStorage.setItem(CUSTOMERS_STORAGE_KEY, JSON.stringify(customers));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadUserName(): string {
  try {
    const raw = window.localStorage.getItem(USER_NAME_STORAGE_KEY);
    const cleaned = raw?.trim();
    if (!cleaned || cleaned === 'Mónica') return DEFAULT_USER_NAME;
    return cleaned;
  } catch {
    return DEFAULT_USER_NAME;
  }
}

export function saveUserName(name: string): string {
  const cleaned = name.trim() || DEFAULT_USER_NAME;
  try {
    window.localStorage.setItem(USER_NAME_STORAGE_KEY, cleaned);
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function loadPinnedToolIds(): ToolId[] {
  try {
    const raw = window.localStorage.getItem(PINNED_TOOLS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PINNED_IDS];
    return normalizePinnedIds(JSON.parse(raw));
  } catch {
    return [...DEFAULT_PINNED_IDS];
  }
}

export function savePinnedToolIds(ids: ToolId[]): void {
  try {
    window.localStorage.setItem(
      PINNED_TOOLS_STORAGE_KEY,
      JSON.stringify(normalizePinnedIds(ids))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotes(): NoteItem[] {
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotes(notes: NoteItem[]): void {
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProducts(): ProductItem[] {
  try {
    const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PRODUCTS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PRODUCTS];
    return parsed.filter(
      (item): item is ProductItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
    );
  } catch {
    return [...DEFAULT_PRODUCTS];
  }
}

export function saveProducts(products: ProductItem[]): void {
  try {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadInventoryCategories(): string[] {
  try {
    const raw = window.localStorage.getItem(INVENTORY_CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
      .map((c) => c.trim());
  } catch {
    return [];
  }
}

export function saveInventoryCategories(categories: string[]): void {
  try {
    window.localStorage.setItem(
      INVENTORY_CATEGORIES_STORAGE_KEY,
      JSON.stringify(categories)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoreSettings(): StoreSettings {
  try {
    const raw = window.localStorage.getItem(STORE_SETTINGS_KEY);
    if (!raw) return DEFAULT_STORE_SETTINGS;
    return { ...DEFAULT_STORE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export function saveStoreSettings(settings: StoreSettings): void {
  try {
    window.localStorage.setItem(STORE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotifications(): AppNotification[] {
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (raw === null) return [...DEFAULT_DEMO_NOTIFICATIONS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_DEMO_NOTIFICATIONS];
    return parsed.filter(
      (item): item is AppNotification =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
    );
  } catch {
    return [...DEFAULT_DEMO_NOTIFICATIONS];
  }
}

export function saveNotifications(notifications: AppNotification[]): void {
  try {
    window.localStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(notifications)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadThemePreference(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return normalizeThemePreference(raw);
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function saveThemePreference(theme: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotificationPreferences(): NotificationPreferences {
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    return normalizeNotificationPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
}

export function saveNotificationPreferences(prefs: NotificationPreferences): void {
  try {
    window.localStorage.setItem(
      NOTIFICATION_PREFS_STORAGE_KEY,
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDebts(): DebtItem[] {
  try {
    const raw = window.localStorage.getItem(DEBTS_STORAGE_KEY);
    if (raw === null) return [...DEFAULT_DEMO_DEBTS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_DEMO_DEBTS];
    return parsed.filter(
      (item): item is DebtItem =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            typeof item.customerName === 'string' &&
            typeof item.amountUsd === 'number'
        )
    );
  } catch {
    return [...DEFAULT_DEMO_DEBTS];
  }
}

export function saveDebts(debts: DebtItem[]): void {
  try {
    window.localStorage.setItem(DEBTS_STORAGE_KEY, JSON.stringify(debts));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedBcvRate(): number {
  try {
    const raw = window.localStorage.getItem(BCV_RATE_STORAGE_KEY);
    if (!raw) return FALLBACK_BCV_RATE;
    const parsed = JSON.parse(raw) as { rate?: unknown };
    if (
      parsed &&
      typeof parsed.rate === 'number' &&
      Number.isFinite(parsed.rate) &&
      parsed.rate > 0
    ) {
      return parsed.rate;
    }
    return FALLBACK_BCV_RATE;
  } catch {
    return FALLBACK_BCV_RATE;
  }
}

export function saveCachedBcvRate(rate: number): void {
  if (!Number.isFinite(rate) || rate <= 0) return;
  try {
    window.localStorage.setItem(
      BCV_RATE_STORAGE_KEY,
      JSON.stringify({ rate, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}


