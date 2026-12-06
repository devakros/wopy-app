import type { NotificationPreferences, ThemePreference } from '../types/wopy';

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  dailyCollectionReminders: true,
  paymentAlerts: true,
};

export function resolveIsDarkTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): boolean {
  if (preference === 'dark') return true;
  if (preference === 'light') return false;
  return systemPrefersDark;
}

export function normalizeThemePreference(raw: unknown): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return DEFAULT_THEME_PREFERENCE;
}

export function normalizeNotificationPreferences(
  raw: unknown
): NotificationPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
  const obj = raw as Partial<NotificationPreferences>;
  return {
    dailyCollectionReminders:
      typeof obj.dailyCollectionReminders === 'boolean'
        ? obj.dailyCollectionReminders
        : DEFAULT_NOTIFICATION_PREFERENCES.dailyCollectionReminders,
    paymentAlerts:
      typeof obj.paymentAlerts === 'boolean'
        ? obj.paymentAlerts
        : DEFAULT_NOTIFICATION_PREFERENCES.paymentAlerts,
  };
}
