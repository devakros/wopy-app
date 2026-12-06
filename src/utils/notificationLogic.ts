import type { AppNotification } from '../types/wopy';

export const DEFAULT_DEMO_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif_demo_andrea',
    title: 'Andrea dice que te pagó $20 USD.',
    quote: 'Ya te transferí mita, revisa',
    timeAgo: 'Hace 3 horas',
    isRead: false,
    kind: 'payment',
    createdAt: '2026-12-02T10:56:00.000Z',
  },
  {
    id: 'notif_demo_victor',
    title: 'Victor dice que pagó $145 USD.',
    quote: 'Hola, te abono esto, revisa el banco',
    timeAgo: 'Hace 5 horas',
    isRead: true,
    kind: 'payment',
    createdAt: '2026-12-02T08:56:00.000Z',
  },
];

export function countUnreadNotifications(notifications: AppNotification[]): number {
  return notifications.reduce((acc, item) => (item.isRead ? acc : acc + 1), 0);
}

export function formatUnreadLabel(unreadCount: number): string {
  if (unreadCount <= 0) return '';
  return `${unreadCount} sin leer`;
}

export function markNotificationRead(
  notifications: AppNotification[],
  notificationId: string
): AppNotification[] {
  let changed = false;
  const next = notifications.map((item) => {
    if (item.id === notificationId && !item.isRead) {
      changed = true;
      return { ...item, isRead: true };
    }
    return item;
  });
  return changed ? next : notifications;
}

export function markAllNotificationsRead(
  notifications: AppNotification[]
): AppNotification[] {
  return notifications.map((item) =>
    item.isRead ? item : { ...item, isRead: true }
  );
}

export function clearAllNotifications(): AppNotification[] {
  return [];
}
