import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#140A1E] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#231433]"
      >
        <Download className="h-4 w-4" />
        <span>Instalar app Wopy</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5E3EA] bg-[#F8F7FA] px-4 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-[#EFECEF]"
      >
        <Smartphone className="h-4 w-4 text-[#7C5CFC]" />
        <span>Instalar en el teléfono</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 id="pwa-guide-title" className="text-base font-semibold text-[#18181B]">
                Instalar Wopy en tu móvil
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#52525B] hover:bg-[#F3F2F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-[#52525B]">
                <li>1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
                <li>2. Desliza hacia abajo y elige <strong>Agregar a inicio</strong>.</li>
                <li>3. Toca <strong>Agregar</strong> para usar Wopy como app nativa.</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-[#52525B]">
                <li>1. Abre el menú del navegador (tres puntos en la esquina).</li>
                <li>2. Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#140A1E] py-2.5 text-sm font-medium text-white hover:bg-[#231433]"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
