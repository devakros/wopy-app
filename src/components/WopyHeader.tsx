import React from 'react';
import { Bell, Menu } from 'lucide-react';
import { HEADER_ICON_BUTTON_CLASS } from '../utils/cardStyles';
import { WopyLogo } from './WopyLogo';

interface WopyHeaderProps {
  onOpenMenu: () => void;
  onOpenNotifications: () => void;
  unreadCount: number;
  isNotificationsOpen?: boolean;
}

export const WopyHeader: React.FC<WopyHeaderProps> = ({
  onOpenMenu,
  onOpenNotifications,
  unreadCount,
  isNotificationsOpen = false,
}) => {
  return (
    <header className="sticky top-0 z-30 shrink-0 bg-[#F4F4F5]/95 backdrop-blur-sm pt-[env(safe-area-inset-top)] dark:bg-[#111115]/95">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
        <button
          type="button"
          onClick={onOpenMenu}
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
          onClick={onOpenNotifications}
          aria-label={
            unreadCount > 0
              ? `Notificaciones (${unreadCount} sin leer)`
              : 'Notificaciones'
          }
          aria-expanded={isNotificationsOpen}
          className={`relative ${HEADER_ICON_BUTTON_CLASS}`}
        >
          <Bell className="h-[19px] w-[19px]" strokeWidth={1.9} />
          {unreadCount > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#A88BFA] px-1 text-[10px] font-bold leading-none text-white tabular-nums ring-2 ring-[#F4F4F5] dark:ring-[#111115]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};
