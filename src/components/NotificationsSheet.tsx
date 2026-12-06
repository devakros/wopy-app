import React, { useEffect, useState } from 'react';
import { Bell, Clock, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppNotification } from '../types/wopy';
import { HEADER_ICON_BUTTON_CLASS } from '../utils/cardStyles';
import {
  countUnreadNotifications,
  formatUnreadLabel,
} from '../utils/notificationLogic';
import { WopyLogo } from './WopyLogo';

interface NotificationsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMenu: () => void;
  onOpenSettings: () => void;
  notifications: AppNotification[];
  onMarkAsRead: (notificationId: string) => void;
  onClearAll: () => void;
  onSelectCustomerById?: (customerId: string) => void;
}

const ReceiptIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4.5 2.75C4.5 2.33579 4.83579 2 5.25 2H14.75C15.1642 2 15.5 2.33579 15.5 2.75V17.25C15.5 17.562 15.1404 17.7366 14.896 17.543L13.3333 16.3056L11.6667 17.625C11.4223 17.8186 11.0777 17.8186 10.8333 17.625L9.16667 16.3056L7.5 17.625C7.25559 17.8186 6.91108 17.8186 6.66667 17.625L5.104 16.3876C4.85959 16.194 4.5 16.3686 4.5 16.6806V2.75Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M7.25 6.25H12.75M7.25 9.25H12.75M7.25 12.25H10.5"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
    />
  </svg>
);

export const NotificationsSheet: React.FC<NotificationsSheetProps> = ({
  isOpen,
  onClose,
  onOpenMenu,
  onOpenSettings,
  notifications,
  onMarkAsRead,
  onClearAll,
  onSelectCustomerById,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const unreadCount = countUnreadNotifications(notifications);
  const unreadLabel = formatUnreadLabel(unreadCount);

  useEffect(() => {
    if (!isOpen) {
      setIsExpanded(false);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-40"
          role="dialog"
          aria-modal="true"
          aria-label="Panel de notificaciones"
        >
          {/* Translucent dark backdrop covering the chat beneath */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
            data-testid="notifications-backdrop"
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
          />

          {/* Top Sheet with rounded-b-3xl */}
          <motion.section
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            data-testid="notifications-sheet"
            className={`relative z-10 flex w-full flex-col rounded-b-3xl bg-[#F4F4F5] shadow-[0_18px_45px_rgba(20,10,30,0.18)] pt-[env(safe-area-inset-top)] dark:bg-[#19191F] dark:shadow-[0_18px_45px_rgba(0,0,0,0.55)] ${
              isExpanded ? 'max-h-[85dvh]' : 'max-h-[75dvh]'
            }`}
          >
            {/* Top Bar inside Sheet (≡ | Wopy | ✕) */}
            <div className="mx-auto flex h-14 w-full max-w-3xl shrink-0 items-center justify-between px-3 sm:px-5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMenu();
                }}
                aria-label="Abrir menú"
                className={HEADER_ICON_BUTTON_CLASS}
              >
                <Menu className="h-[20px] w-[20px]" strokeWidth={2} />
              </button>

              <div className="flex items-center justify-center">
                <WopyLogo />
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar notificaciones"
                data-testid="close-notifications-button"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1C1C1C] bg-white text-[#18181B] shadow-2xs transition-colors hover:bg-[#FAFAFB] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/25 dark:bg-[#111115] dark:text-[#F4F4F5] dark:hover:bg-white/10"
              >
                <X className="h-[20px] w-[20px]" strokeWidth={1.9} />
              </button>
            </div>

            {/* Section Header: Bell + Notificaciones | Unread counter + Vaciar */}
            <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center justify-between px-4 pt-1 pb-3 sm:px-6">
              <div className="flex items-center gap-2">
                <Bell
                  className="h-[18px] w-[18px] text-[#18181B] dark:text-[#F4F4F5]"
                  strokeWidth={1.9}
                />
                <h2 className="text-[16px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                  Notificaciones
                </h2>
              </div>

              <div className="flex items-center gap-2.5">
                {unreadCount > 0 && (
                  <span
                    data-testid="notifications-unread-count"
                    className="text-[13px] font-medium text-[#18181B] tabular-nums dark:text-[#F4F4F5]"
                  >
                    {unreadLabel}
                  </span>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    aria-label="Vaciar notificaciones"
                    data-testid="clear-notifications-button"
                    className="rounded-lg px-2 py-1 text-[12px] font-medium text-[#71717A] transition-colors hover:bg-[#F3F2F6] hover:text-[#18181B] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#A1A1AA] dark:hover:bg-white/10 dark:hover:text-[#F4F4F5]"
                  >
                    Vaciar
                  </button>
                )}
              </div>
            </div>

            {/* Body: Cards List OR Empty State */}
            <div
              className={`mx-auto w-full max-w-3xl overflow-y-auto px-4 sm:px-6 ${
                isExpanded ? 'max-h-[55dvh]' : 'max-h-[42dvh]'
              }`}
            >
              {notifications.length === 0 ? (
                <div
                  data-testid="notifications-empty"
                  className="flex min-h-[200px] flex-col items-center justify-center px-6 py-8 text-center"
                >
                  <Bell
                    className="h-7 w-7 text-[#8E8E98]"
                    strokeWidth={1.7}
                  />
                  <p className="mt-3 text-[14px] leading-snug text-[#71717A] dark:text-[#A1A1AA]">
                    No tienes
                    <br />
                    notificaciones nuevas
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5 pb-1" data-testid="notifications-list">
                  {notifications.map((item) => {
                    const isUnread = !item.isRead;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onMarkAsRead(item.id);
                            if (item.customerId && onSelectCustomerById) {
                              onClose();
                              onSelectCustomerById(item.customerId);
                            }
                          }}
                          data-testid={`notification-card-${item.id}`}
                          data-read={item.isRead ? 'true' : 'false'}
                          className={`relative flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                            isUnread
                              ? 'border border-[#1C1C1C] bg-white shadow-2xs hover:bg-[#FAFAFB] active:scale-[0.995] dark:border-[#AB8FFF] dark:bg-white/8 dark:hover:bg-white/12'
                              : 'border border-[#1C1C1C]/35 bg-white/80 opacity-75 hover:opacity-95 dark:border-white/10 dark:bg-white/4'
                          }`}
                        >
                          <ReceiptIcon
                            className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
                              isUnread
                                ? 'text-[#18181B] dark:text-[#F4F4F5]'
                                : 'text-[#71717A] dark:text-[#A1A1AA]'
                            }`}
                          />

                          <div className="min-w-0 flex-1 pr-5">
                            <p
                              className={`text-[13.5px] leading-snug ${
                                isUnread
                                  ? 'font-semibold text-[#18181B] dark:text-[#F4F4F5]'
                                  : 'font-medium text-[#71717A] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {item.title}
                            </p>

                            {item.quote ? (
                              <p
                                className={`mt-0.5 text-[12.5px] italic leading-snug ${
                                  isUnread
                                    ? 'text-[#3F3F46] dark:text-[#D4D4D8]'
                                    : 'text-[#8E8E98] dark:text-[#71717A]'
                                }`}
                              >
                                “{item.quote}”
                              </p>
                            ) : item.description ? (
                              <p
                                className={`mt-0.5 text-[12.5px] leading-snug ${
                                  isUnread
                                    ? 'text-[#3F3F46] dark:text-[#D4D4D8]'
                                    : 'text-[#8E8E98] dark:text-[#71717A]'
                                }`}
                              >
                                {item.description}
                              </p>
                            ) : null}

                            <div
                              className={`mt-1.5 flex items-center gap-1.5 text-[12px] ${
                                isUnread
                                  ? 'text-[#3F3F46] dark:text-[#D4D4D8]'
                                  : 'text-[#8E8E98] dark:text-[#71717A]'
                              }`}
                            >
                              <Clock
                                className="h-3.5 w-3.5 shrink-0"
                                strokeWidth={isUnread ? 1.85 : 1.7}
                              />
                              <span>{item.timeAgo}</span>
                            </div>
                          </div>

                          <span
                            aria-label={isUnread ? 'Sin leer' : 'Leída'}
                            className={`absolute right-3.5 top-3.5 h-2.5 w-2.5 rounded-full ${
                              isUnread
                                ? 'bg-[#A88BFA]'
                                : 'bg-[#E4E4E7] dark:bg-white/20'
                            }`}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Footer: Two-column actions ("Ver todas" | "Configuración") */}
            <div className="mx-auto grid w-full max-w-3xl shrink-0 grid-cols-2 px-4 pt-3 pb-4 sm:px-6">
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="flex min-h-[40px] items-center justify-center rounded-xl text-[13.5px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
              >
                {isExpanded ? 'Ver menos' : 'Ver todas'}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="flex min-h-[40px] items-center justify-center rounded-xl text-[13.5px] font-medium text-[#18181B] transition-colors hover:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#F4F4F5] dark:hover:bg-white/10"
              >
                Configuración
              </button>
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
};
