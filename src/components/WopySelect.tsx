import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface WopySelectOption<T extends string> {
  value: T;
  label: string;
  badgeClassName?: string;
  count?: number;
  icon?: React.ReactNode;
}

interface WopySelectProps<T extends string> {
  id?: string;
  label: string;
  value: T;
  placeholder?: string;
  options: Array<WopySelectOption<T>>;
  onChange: (value: T) => void;
  testIdPrefix?: string;
}

export function WopySelect<T extends string>({
  id,
  label,
  value,
  placeholder,
  options,
  onChange,
  testIdPrefix,
}: WopySelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const generatedId = useId();
  const labelId = `${id ?? generatedId}-label`;
  const buttonId = id ?? `${generatedId}-button`;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);
  const showPlaceholder = !selectedOption && Boolean(placeholder);

  return (
    <div ref={containerRef} className="relative">
      <label
        id={labelId}
        htmlFor={buttonId}
        className="mb-1.5 block text-[13.5px] font-medium text-[#18181B] dark:text-[#F4F4F5]"
      >
        {label}
      </label>

      <button
        id={buttonId}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${labelId} ${buttonId}`}
        data-testid={testIdPrefix ? `${testIdPrefix}-button` : undefined}
        className={`flex h-[48px] w-full items-center justify-between gap-2 rounded-2xl border bg-white px-3.5 text-left transition-all focus-visible:border-[#1C1C1C]/80 focus-visible:ring-4 focus-visible:ring-[#EAE7F2] focus-visible:outline-none dark:bg-white/5 dark:focus-visible:border-white/60 dark:focus-visible:ring-white/12 ${
          isOpen
            ? 'border-[#1C1C1C]/80 ring-4 ring-[#EAE7F2] dark:border-white/60 dark:ring-white/12'
            : 'border-[#71717A]/70 hover:border-[#52525B] dark:border-white/25'
        }`}
      >
        {selectedOption?.badgeClassName ? (
          <span
            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap ${selectedOption.badgeClassName}`}
          >
            {selectedOption.label}
          </span>
        ) : (
          <span
            className={`flex min-w-0 items-center gap-2 truncate text-[15px] ${
              showPlaceholder
                ? 'text-[#9A96A3] dark:text-[#71717A]'
                : 'text-[#18181B] dark:text-[#F4F4F5]'
            }`}
          >
            {selectedOption?.icon && (
              <span className="shrink-0 text-[#52525B] dark:text-[#A1A1AA]">
                {selectedOption.icon}
              </span>
            )}
            <span className="truncate">
              {selectedOption?.label ?? placeholder ?? value}
            </span>
          </span>
        )}

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#52525B] transition-transform duration-150 dark:text-[#A1A1AA] ${
            isOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-labelledby={labelId}
          data-testid={testIdPrefix ? `${testIdPrefix}-menu` : undefined}
          className="absolute left-0 right-0 top-full z-40 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-[0_10px_28px_rgba(20,10,30,0.10)] dark:border-white/15 dark:bg-[#22222A]"
        >
          {options.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-[#71717A] dark:text-[#A1A1AA]">
              Aún no hay categorías. Crea una abajo.
            </p>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#F3F2F6] font-semibold dark:bg-white/14'
                      : 'font-medium hover:bg-[#F8F7FA] dark:hover:bg-white/8'
                  }`}
                >
                  {opt.badgeClassName ? (
                    <span
                      className={`inline-flex items-center rounded-lg px-2.5 py-1 text-[12.5px] font-medium whitespace-nowrap ${opt.badgeClassName}`}
                    >
                      {opt.label}
                    </span>
                  ) : (
                    <span className="flex min-w-0 items-center gap-2 text-[14px] text-[#18181B] dark:text-[#F4F4F5]">
                      {opt.icon && (
                        <span className="shrink-0 text-[#52525B] dark:text-[#A1A1AA]">
                          {opt.icon}
                        </span>
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                  )}

                  {typeof opt.count === 'number' && (
                    <span
                      className={`inline-flex min-w-[24px] shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums ${
                        isSelected
                          ? 'bg-white text-[#18181B] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:bg-[#111115] dark:text-[#F4F4F5]'
                          : 'bg-gray-100 text-[#52525B] dark:bg-white/10 dark:text-[#A1A1AA]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
