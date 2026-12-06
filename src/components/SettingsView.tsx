import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Monitor,
  Moon,
  RotateCcw,
  SquarePen,
  Sun,
  User,
} from 'lucide-react';
import type {
  NotificationPreferences,
  StoreSettings,
  ThemePreference,
} from '../types/wopy';
import { PWAInstallButton } from './PWAInstallButton';

export type SettingsRoute =
  | 'settings'
  | 'settings:account'
  | 'settings:notifications'
  | 'settings:theme';

interface SettingsViewProps {
  route: SettingsRoute;
  isTop?: boolean;
  onNavigateSubView: (nextRoute: SettingsRoute) => void;
  onBack: () => void;
  userName: string;
  storeSettings: StoreSettings;
  onSaveProfile: (payload: { userName: string; storeName: string }) => void;
  themePreference: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  notificationPrefs: NotificationPreferences;
  onChangeNotificationPrefs: (next: NotificationPreferences) => void;
  onNewConversation: () => void;
  onResetPins: () => void;
  onResetNotifications: () => void;
}

const ThemeContrastIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.75" />
    <path d="M12 7.5A4.5 4.5 0 0 1 12 16.5V7.5Z" fill="currentColor" />
    <path
      d="M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.28 5.28L6.7 6.7M17.3 17.3L18.72 18.72M18.72 5.28L17.3 6.7M6.7 17.3L5.28 18.72"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

const ROUTE_TITLES: Record<SettingsRoute, string> = {
  settings: 'Configuración',
  'settings:account': 'Administrar cuenta',
  'settings:notifications': 'Notificaciones',
  'settings:theme': 'Tema',
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  route,
  isTop = true,
  onNavigateSubView,
  onBack,
  userName,
  storeSettings,
  onSaveProfile,
  themePreference,
  onChangeTheme,
  notificationPrefs,
  onChangeNotificationPrefs,
  onNewConversation,
  onResetPins,
  onResetNotifications,
}) => {
  const [draftUserName, setDraftUserName] = useState(userName);
  const [draftStoreName, setDraftStoreName] = useState(storeSettings.storeName);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDraftUserName(userName);
    setDraftStoreName(storeSettings.storeName);
  }, [userName, storeSettings.storeName]);

  useEffect(() => {
    if (!isTop) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTop, onBack]);

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      userName: draftUserName.trim() || userName,
      storeName: draftStoreName.trim() || storeSettings.storeName,
    });
    setFeedback('Datos de cuenta actualizados');
  };

  const themeOptions: Array<{
    id: ThemePreference;
    label: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'light',
      label: 'Claro',
      description: 'Fondo blanco luminoso (predeterminado)',
      icon: <Sun className="h-5 w-5" strokeWidth={1.85} />,
    },
    {
      id: 'dark',
      label: 'Oscuro',
      description: 'Ideal para trabajar de noche o ahorrar batería',
      icon: <Moon className="h-5 w-5" strokeWidth={1.85} />,
    },
    {
      id: 'system',
      label: 'Sistema',
      description: 'Se adapta automáticamente a tu dispositivo',
      icon: <Monitor className="h-5 w-5" strokeWidth={1.85} />,
    },
  ];

  return (
    <div
      data-testid={route === 'settings' ? 'settings-view' : `settings-view-${route}`}
      className="flex h-full w-full flex-col bg-[#F4F4F5] text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Top Header */}
      <header className="shrink-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onBack}
            aria-label={
              route === 'settings' ? 'Volver' : 'Volver a Configuración'
            }
            data-testid={
              route === 'settings'
                ? 'settings-back-button'
                : `settings-back-button-${route}`
            }
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1C1C1C] bg-white text-[#18181B] shadow-2xs transition-colors hover:bg-[#FAFAFB] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/25 dark:bg-[#19191F] dark:text-[#F4F4F5] dark:hover:bg-white/10"
          >
            <ArrowLeft className="h-[20px] w-[20px]" strokeWidth={1.9} />
          </button>

          <h1 className="text-[17px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            {ROUTE_TITLES[route]}
          </h1>

          <div className="h-11 w-11" aria-hidden="true" />
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 pt-2 pb-4">
        <div className="mx-auto w-full max-w-3xl">
          {route === 'settings' && (
            <div data-testid="settings-main-screen">
              <h2 className="px-2 pb-2 text-[13.5px] font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Configuración principal
              </h2>

              <ul className="space-y-2">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSubView('settings:account')}
                    data-testid="settings-option-account"
                    className="flex min-h-[48px] w-full items-center rounded-xl border border-[#1C1C1C] bg-white shadow-2xs transition-colors hover:bg-[#FAFAFB] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:bg-white/8 dark:active:bg-white/12"
                  >
                    <span className="flex min-h-[48px] flex-1 items-center gap-3.5 py-2 pl-3.5 pr-2 text-left text-[15.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      <User
                        className="h-[20px] w-[20px] shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
                        strokeWidth={1.8}
                      />
                      <span className="truncate">Administrar cuenta</span>
                    </span>
                    <span className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#71717A] dark:text-[#A1A1AA]">
                      <ChevronRight
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.85}
                      />
                    </span>
                  </button>
                </li>

                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSubView('settings:notifications')}
                    data-testid="settings-option-notifications"
                    className="flex min-h-[48px] w-full items-center rounded-xl border border-[#1C1C1C] bg-white shadow-2xs transition-colors hover:bg-[#FAFAFB] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:bg-white/8 dark:active:bg-white/12"
                  >
                    <span className="flex min-h-[48px] flex-1 items-center gap-3.5 py-2 pl-3.5 pr-2 text-left text-[15.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      <Bell
                        className="h-[20px] w-[20px] shrink-0 text-[#18181B] dark:text-[#F4F4F5]"
                        strokeWidth={1.8}
                      />
                      <span className="truncate">Notificaciones</span>
                    </span>
                    <span className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#71717A] dark:text-[#A1A1AA]">
                      <ChevronRight
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.85}
                      />
                    </span>
                  </button>
                </li>

                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSubView('settings:theme')}
                    data-testid="settings-option-theme"
                    className="flex min-h-[48px] w-full items-center rounded-xl border border-[#1C1C1C] bg-white shadow-2xs transition-colors hover:bg-[#FAFAFB] active:bg-[#F3F2F6] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:border-white/15 dark:bg-[#19191F] dark:hover:bg-white/8 dark:active:bg-white/12"
                  >
                    <span className="flex min-h-[48px] flex-1 items-center gap-3.5 py-2 pl-3.5 pr-2 text-left text-[15.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      <ThemeContrastIcon className="h-[20px] w-[20px] shrink-0 text-[#18181B] dark:text-[#F4F4F5]" />
                      <span className="truncate">Tema</span>
                    </span>
                    <span className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#71717A] dark:text-[#A1A1AA]">
                      <ChevronRight
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.85}
                      />
                    </span>
                  </button>
                </li>
              </ul>
            </div>
          )}

          {route === 'settings:account' && (
            <div data-testid="settings-subview-account" className="space-y-6">
              <form onSubmit={handleSaveAccount} className="space-y-4">
                <div>
                  <label
                    htmlFor="account-user-name"
                    className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    Nombre de la usuaria
                  </label>
                  <input
                    id="account-user-name"
                    type="text"
                    value={draftUserName}
                    onChange={(e) => {
                      setDraftUserName(e.target.value);
                      setFeedback(null);
                    }}
                    placeholder="Ej. Mónica Salas"
                    className="mt-1.5 w-full rounded-xl border border-[#1C1C1C] bg-white px-3.5 py-2.5 text-[15px] text-[#18181B] shadow-2xs focus:border-[#7C5CFC] focus:bg-white focus:outline-none dark:border-white/20 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:bg-white/10"
                  />
                  <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    Se usa en tu saludo inicial del chat y en tu perfil.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="account-store-name"
                    className="block text-xs font-semibold text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    Nombre de la tienda
                  </label>
                  <input
                    id="account-store-name"
                    type="text"
                    value={draftStoreName}
                    onChange={(e) => {
                      setDraftStoreName(e.target.value);
                      setFeedback(null);
                    }}
                    placeholder="Ej. Boutique Monica"
                    className="mt-1.5 w-full rounded-xl border border-[#1C1C1C] bg-white px-3.5 py-2.5 text-[15px] text-[#18181B] shadow-2xs focus:border-[#7C5CFC] focus:bg-white focus:outline-none dark:border-white/20 dark:bg-white/5 dark:text-[#F4F4F5] dark:focus:bg-white/10"
                  />
                </div>

                {feedback && (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD]"
                  >
                    {feedback}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="save-account-button"
                  className="w-full rounded-xl bg-[#140A1E] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#231433] dark:bg-[#AB8FFF] dark:text-[#140A1E] dark:hover:bg-[#BCA4FF]"
                >
                  Guardar cambios
                </button>
              </form>

              <div className="space-y-2.5 border-t border-[#ECEAEF] pt-5 dark:border-white/10">
                <button
                  type="button"
                  onClick={onNewConversation}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#1C1C1C] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] shadow-2xs hover:bg-[#FAFAFB] dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <SquarePen className="h-4 w-4 text-[#7C5CFC]" />
                  <span>Nueva conversación</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onResetPins();
                    setFeedback('Herramientas favoritas restauradas');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#1C1C1C] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] shadow-2xs hover:bg-[#FAFAFB] dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" />
                  <span>Restaurar herramientas favoritas</span>
                </button>

                <PWAInstallButton />
              </div>
            </div>
          )}

          {route === 'settings:notifications' && (
            <div
              data-testid="settings-subview-notifications"
              className="space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#1C1C1C] bg-white px-4 py-3.5 shadow-2xs dark:border-white/15 dark:bg-[#19191F]">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      Recordatorios de cobros del día
                    </p>
                    <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      Recibe avisos diarios sobre pagos pendientes de tus clientes.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationPrefs.dailyCollectionReminders}
                    aria-label="Recordatorios de cobros del día"
                    data-testid="switch-daily-reminders"
                    onClick={() =>
                      onChangeNotificationPrefs({
                        ...notificationPrefs,
                        dailyCollectionReminders:
                          !notificationPrefs.dailyCollectionReminders,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                      notificationPrefs.dailyCollectionReminders
                        ? 'bg-[#7C5CFC]'
                        : 'bg-[#D4D4D8] dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        notificationPrefs.dailyCollectionReminders
                          ? 'translate-x-6'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#1C1C1C] bg-white px-4 py-3.5 shadow-2xs dark:border-white/15 dark:bg-[#19191F]">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      Alertas de pagos recibidos
                    </p>
                    <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      Notifica cuando una clienta reporte un abono o transferencia.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationPrefs.paymentAlerts}
                    aria-label="Alertas de pagos recibidos"
                    data-testid="switch-payment-alerts"
                    onClick={() =>
                      onChangeNotificationPrefs({
                        ...notificationPrefs,
                        paymentAlerts: !notificationPrefs.paymentAlerts,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                      notificationPrefs.paymentAlerts
                        ? 'bg-[#7C5CFC]'
                        : 'bg-[#D4D4D8] dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        notificationPrefs.paymentAlerts
                          ? 'translate-x-6'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="border-t border-[#ECEAEF] pt-5 dark:border-white/10">
                {feedback && (
                  <p
                    role="status"
                    className="mb-2.5 text-xs font-medium text-[#6D28D9] dark:text-[#C4B5FD]"
                  >
                    {feedback}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onResetNotifications();
                    setFeedback('Notificaciones de prueba restauradas');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#E5E3EA] bg-[#FAF9FC] px-4 py-2.5 text-sm font-medium text-[#18181B] hover:bg-[#F2F0F6] dark:border-white/10 dark:bg-white/5 dark:text-[#F4F4F5] dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4 text-[#7C5CFC]" />
                  <span>Restaurar notificaciones de prueba</span>
                </button>
              </div>
            </div>
          )}

          {route === 'settings:theme' && (
            <div
              role="radiogroup"
              aria-label="Seleccionar tema"
              data-testid="settings-subview-theme"
              className="space-y-2.5"
            >
              {themeOptions.map((option) => {
                const selected = themePreference === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`theme-option-${option.id}`}
                    onClick={() => onChangeTheme(option.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left shadow-2xs transition-all focus-visible:outline-2 focus-visible:outline-[#7C5CFC] ${
                      selected
                        ? 'border-[#1C1C1C] bg-white ring-2 ring-[#1C1C1C]/15 dark:border-[#AB8FFF] dark:bg-white/10'
                        : 'border-[#1C1C1C] bg-white hover:bg-[#FAFAFB] dark:border-white/15 dark:bg-[#19191F] dark:hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="text-[#18181B] dark:text-[#F4F4F5]">
                        {option.icon}
                      </span>
                      <div>
                        <p className="text-[15px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {option.label}
                        </p>
                        <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                          {option.description}
                        </p>
                      </div>
                    </div>

                    {selected && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#140A1E] text-white dark:bg-[#AB8FFF] dark:text-[#140A1E]">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
