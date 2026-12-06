import React, { useEffect, useMemo, useState } from 'react';
import { Settings, X } from 'lucide-react';
import type { ToolDefinition, ToolId } from '../types/wopy';
import { splitToolsByPinned } from '../utils/drawerLogic';
import { ToolIcon, UprightPinIcon } from './DrawerIcons';

const AVATAR_PATH = '/src/assets/images/monica_salas_avatar_1796247829058.jpg';

interface SideDrawerProps {
  isTop?: boolean;
  onClose: () => void;
  activeTool: ToolId;
  pinnedToolIds: ToolId[];
  userName: string;
  onSelectTool: (toolId: ToolId) => void;
  onTogglePin: (toolId: ToolId) => void;
  onOpenSettings: () => void;
}

export const SideDrawer: React.FC<SideDrawerProps> = ({
  isTop = true,
  onClose,
  activeTool,
  pinnedToolIds,
  userName,
  onSelectTool,
  onTogglePin,
  onOpenSettings,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const { favorites, tools } = useMemo(
    () => splitToolsByPinned(pinnedToolIds),
    [pinnedToolIds]
  );

  const initials = useMemo(() => {
    const parts = userName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'MS';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [userName]);

  useEffect(() => {
    if (!isTop) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTop, onClose]);

  const renderToolRow = (item: ToolDefinition, isPinned: boolean) => {
    const isActive = activeTool === item.id;
    const isLocked = Boolean(item.lockedPinned);

    return (
      <div
        key={item.id}
        data-testid={`drawer-item-${item.id}`}
        className={`flex items-center rounded-xl transition-colors ${
          isActive
            ? 'bg-[#EBE9EF] dark:bg-white/12'
            : 'hover:bg-[#F6F5F9] dark:hover:bg-white/6'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectTool(item.id)}
          className="flex min-h-[44px] flex-1 items-center gap-3.5 py-2 pl-3 pr-2 text-left text-[15.5px] font-medium text-[#18181B] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] rounded-l-xl dark:text-[#F4F4F5]"
        >
          <ToolIcon
            toolId={item.id}
            className="h-[20px] w-[20px] shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
          />
          <span className="truncate">{item.label}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isLocked) {
              onTogglePin(item.id);
            }
          }}
          aria-disabled={isLocked}
          aria-label={
            isLocked
              ? `${item.label} siempre fijado en Favoritas`
              : isPinned
              ? `Quitar ${item.label} de Favoritas`
              : `Fijar ${item.label} en Favoritas`
          }
          title={
            isLocked
              ? 'Chat permanece en Favoritas'
              : isPinned
              ? 'Quitar de Favoritas'
              : 'Fijar en Favoritas'
          }
          data-testid={`pin-button-${item.id}`}
          className={`mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
            isLocked
              ? 'cursor-default opacity-90'
              : 'hover:bg-black/5 active:scale-95 dark:hover:bg-white/10'
          }`}
        >
          <UprightPinIcon filled={isPinned} />
        </button>
      </div>
    );
  };

  return (
    <aside
      data-testid="side-drawer"
      aria-label="Tus herramientas"
      className="flex h-full w-full flex-col bg-[#F4F4F5] dark:bg-[#111115]"
    >
      {/* Header */}
      <div className="shrink-0 px-5 pt-[max(18px,env(safe-area-inset-top))] pb-3">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
          <h2 className="text-[16.5px] font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Tus herramientas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1C1C1C] bg-white text-[#18181B] shadow-2xs transition-colors hover:bg-[#FAFAFB] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/25 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <X className="h-[19px] w-[19px]" strokeWidth={1.85} />
          </button>
        </div>
      </div>

      {/* Scrollable Navigation Sections */}
      <nav
        aria-label="Secciones de Wopy"
        className="flex-1 overflow-y-auto px-4 pt-2 pb-4"
      >
        <div className="mx-auto w-full max-w-3xl">
          {/* Favoritas Section */}
          <div data-testid="drawer-section-favoritas">
            <h3 className="px-2 pb-2 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
              Favoritas
            </h3>
            <div className="space-y-0.5">
              {favorites.map((item) => renderToolRow(item, true))}
            </div>
          </div>

          {/* Herramientas Section */}
          {tools.length > 0 && (
            <div className="mt-6" data-testid="drawer-section-herramientas">
              <h3 className="px-2 pb-2 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Herramientas
              </h3>
              <div className="space-y-0.5">
                {tools.map((item) => renderToolRow(item, false))}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Fixed Footer: User Profile + Settings Gear */}
      <div className="shrink-0 border-t border-[#F0EEF4] px-4 py-3 pb-[max(14px,env(safe-area-inset-bottom))] dark:border-white/10">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {avatarFailed ? (
              <div
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#140A1E] text-xs font-semibold text-white dark:bg-[#AB8FFF] dark:text-[#140A1E]"
              >
                {initials}
              </div>
            ) : (
              <img
                src={AVATAR_PATH}
                alt={userName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-10 w-10 shrink-0 rounded-full object-cover border border-[#E5E3EA] dark:border-white/15"
              />
            )}
            <span className="truncate text-[15px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
              {userName}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Configuración"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1C1C1C] bg-white text-[#18181B] shadow-2xs transition-colors hover:bg-[#FAFAFB] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/25 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <Settings className="h-[20px] w-[20px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );
};
