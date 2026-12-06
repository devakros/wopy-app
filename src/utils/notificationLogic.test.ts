import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEMO_NOTIFICATIONS,
  clearAllNotifications,
  countUnreadNotifications,
  formatUnreadLabel,
  markAllNotificationsRead,
  markNotificationRead,
} from './notificationLogic';

test('DEFAULT_DEMO_NOTIFICATIONS starts with 1 unread (Andrea) and 1 read (Victor)', () => {
  assert.equal(DEFAULT_DEMO_NOTIFICATIONS.length, 2);
  assert.equal(DEFAULT_DEMO_NOTIFICATIONS[0].isRead, false);
  assert.equal(DEFAULT_DEMO_NOTIFICATIONS[1].isRead, true);
  assert.equal(countUnreadNotifications(DEFAULT_DEMO_NOTIFICATIONS), 1);
  assert.equal(formatUnreadLabel(1), '1 sin leer');
});

test('markNotificationRead marks unread notification as read and updates unread label', () => {
  const updated = markNotificationRead(
    DEFAULT_DEMO_NOTIFICATIONS,
    'notif_demo_andrea'
  );
  assert.equal(updated[0].isRead, true);
  assert.equal(countUnreadNotifications(updated), 0);
  assert.equal(formatUnreadLabel(0), '');

  // Already-read notification returns same reference
  const noOp = markNotificationRead(updated, 'notif_demo_andrea');
  assert.equal(noOp, updated);
});

test('markAllNotificationsRead marks every item as read', () => {
  const updated = markAllNotificationsRead(DEFAULT_DEMO_NOTIFICATIONS);
  assert.equal(countUnreadNotifications(updated), 0);
  assert.ok(updated.every((item) => item.isRead));
});

test('clearAllNotifications returns empty array', () => {
  assert.deepEqual(clearAllNotifications(), []);
});
