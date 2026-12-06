import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeNotificationPreferences,
  normalizeThemePreference,
  resolveIsDarkTheme,
} from './themeLogic';

test('resolveIsDarkTheme maps light, dark, and system preferences accurately', () => {
  assert.equal(resolveIsDarkTheme('light', true), false);
  assert.equal(resolveIsDarkTheme('light', false), false);
  assert.equal(resolveIsDarkTheme('dark', false), true);
  assert.equal(resolveIsDarkTheme('dark', true), true);
  assert.equal(resolveIsDarkTheme('system', true), true);
  assert.equal(resolveIsDarkTheme('system', false), false);
});

test('normalizeThemePreference falls back to light for invalid values', () => {
  assert.equal(normalizeThemePreference('dark'), 'dark');
  assert.equal(normalizeThemePreference('system'), 'system');
  assert.equal(normalizeThemePreference('invalid'), 'light');
  assert.equal(normalizeThemePreference(null), 'light');
});

test('normalizeNotificationPreferences merges partial or invalid objects safely', () => {
  assert.deepEqual(
    normalizeNotificationPreferences(null),
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  assert.deepEqual(
    normalizeNotificationPreferences({ dailyCollectionReminders: false }),
    { dailyCollectionReminders: false, paymentAlerts: true }
  );
});
