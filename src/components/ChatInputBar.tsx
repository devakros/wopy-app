import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Camera,
  ImagePlus,
  Mic,
  Paperclip,
  Plus,
  Square,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ChatAttachment } from '../types/wopy';

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface ChatInputBarProps {
  onSend: (text: string, attachment?: ChatAttachment) => void;
  onOpenCustomers: () => void;
  disabled?: boolean;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  onSend,
  onOpenCustomers,
  disabled = false,
}) => {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | undefined>(undefined);
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!disabled) {
      submittingRef.current = false;
    }
  }, [disabled]);

  useEffect(() => {
    const syncHeight = () => {
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = 'auto';
      const nextHeight = Math.min(el.scrollHeight, 112);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > 112 ? 'auto' : 'hidden';
    };

    syncHeight();

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) syncHeight();
      });
    }
    return () => {
      cancelled = true;
    };
  }, [text]);

  useEffect(() => {
    if (!isPlusMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isPlusMenuOpen]);

  const hasContent = text.trim().length > 0 || Boolean(attachment);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (disabled || submittingRef.current || !hasContent) return;
    submittingRef.current = true;
    const messageText = text.trim();
    const stagedAttachment = attachment;
    setText('');
    setAttachment(undefined);
    setVoiceHint(null);
    onSend(messageText, stagedAttachment);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          name: file.name,
          mimeType: file.type || 'image/jpeg',
          dataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleVoiceToggle = () => {
    setVoiceHint(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceHint('Dictado de voz no disponible en este navegador. Escribe tu mensaje.');
      textareaRef.current?.focus();
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'es-ES';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setText((prev) => (prev ? `${prev} ${transcript}` : transcript));
          textareaRef.current?.focus();
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
        setVoiceHint('No se pudo escuchar el micrófono. Intenta escribir.');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceHint('No se pudo iniciar el micrófono.');
    }
  };

  const applyQuickPrompt = (template: string) => {
    setIsPlusMenuOpen(false);
    setText(template);
    textareaRef.current?.focus();
  };

  return (
    <div className="shrink-0 bg-[#F4F4F5] px-3.5 pt-2 pb-[max(14px,env(safe-area-inset-bottom))] dark:bg-[#111115] sm:px-5">
      <div className="mx-auto w-full max-w-2xl">
        {voiceHint && (
          <div className="mb-2 flex items-center justify-between rounded-xl bg-[#F6F5F9] px-3 py-1.5 text-xs text-[#52525B]">
            <span>{voiceHint}</span>
            <button
              type="button"
              onClick={() => setVoiceHint(null)}
              aria-label="Cerrar aviso de voz"
              className="ml-2 text-[#71717A] hover:text-[#18181B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {attachment && (
          <div className="mb-2 inline-flex items-center gap-2 rounded-2xl border border-[#E5E3EA] bg-[#FAF9FC] p-1.5 pr-2.5">
            <img
              src={attachment.dataUrl}
              alt={attachment.name}
              className="h-10 w-10 rounded-xl object-cover"
            />
            <span className="max-w-[160px] truncate text-xs font-medium text-[#18181B]">
              {attachment.name}
            </span>
            <button
              type="button"
              onClick={() => setAttachment(undefined)}
              aria-label="Quitar imagen adjunta"
              className="flex h-6 w-6 items-center justify-center rounded-full text-[#52525B] hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="relative flex w-full items-end gap-2">
          {isPlusMenuOpen && (
            <div
              ref={plusMenuRef}
              className="absolute bottom-14 left-0 z-30 w-64 rounded-2xl border border-[#E5E3EA] bg-white p-1.5 shadow-lg"
            >
              <button
                type="button"
                onClick={() =>
                  applyQuickPrompt('Hoy vino una cliente nueva llamada ')
                }
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#18181B] hover:bg-[#F4F3F7]"
              >
                <UserPlus className="h-4 w-4 text-[#7C5CFC]" />
                <span>Registrar cliente nuevo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlusMenuOpen(false);
                  onOpenCustomers();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#18181B] hover:bg-[#F4F3F7]"
              >
                <Users className="h-4 w-4 text-[#52525B]" />
                <span>Ver libreta de clientes</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlusMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#18181B] hover:bg-[#F4F3F7]"
              >
                <ImagePlus className="h-4 w-4 text-[#52525B]" />
                <span>Subir foto de prenda</span>
              </button>
            </div>
          )}

          <div className="flex min-h-[48px] min-w-0 flex-1 items-center rounded-[26px] border border-zinc-200 bg-white px-1.5 shadow-2xs transition-all focus-within:border-zinc-300 focus-within:ring-2 focus-within:ring-zinc-200/70 dark:border-white/15 dark:bg-[#19191F] dark:focus-within:border-white/25 dark:focus-within:ring-white/15">
            <button
              type="button"
              onClick={() => setIsPlusMenuOpen((prev) => !prev)}
              aria-label="Más acciones"
              aria-expanded={isPlusMenuOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#3F3F46] transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#D4D4D8] dark:hover:bg-white/10"
            >
              <Plus className="h-[20px] w-[20px]" strokeWidth={1.9} />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe aquí"
              aria-label="Escribe aquí"
              disabled={disabled}
              className="max-h-28 min-w-0 w-full flex-1 resize-none appearance-none overflow-x-hidden overflow-y-hidden border-0 bg-transparent px-1 py-2.5 text-[15.5px] leading-snug text-[#18181B] placeholder:text-[#71717A] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden focus:outline-none disabled:opacity-60 dark:text-[#F4F4F5] dark:placeholder:text-[#A1A1AA]"
            />

            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              aria-label="Tomar foto"
              className="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-[#27272A] transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#D4D4D8] dark:hover:bg-white/10"
            >
              <Camera className="h-[19px] w-[19px]" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Adjuntar archivo"
              className="mr-0.5 flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-[#27272A] transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:text-[#D4D4D8] dark:hover:bg-white/10"
            >
              <Paperclip className="h-[19px] w-[19px]" strokeWidth={1.85} />
            </button>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
              tabIndex={-1}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              tabIndex={-1}
            />
          </div>

          {hasContent ? (
            <button
              type="submit"
              disabled={disabled}
              aria-label="Enviar mensaje"
              data-testid="send-button"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#140A1E] text-white shadow-sm transition-transform hover:bg-[#241335] active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFC] dark:bg-[#AB8FFF] dark:text-[#140A1E] dark:hover:bg-[#BCA4FF]"
            >
              <ArrowUp className="h-[20px] w-[20px]" strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleVoiceToggle}
              disabled={disabled}
              aria-label={isListening ? 'Detener dictado' : 'Dictar por voz'}
              data-testid="mic-button"
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFC] ${
                isListening
                  ? 'bg-[#7C5CFC] ring-4 ring-[#7C5CFC]/25'
                  : 'bg-[#140A1E] hover:bg-[#241335] dark:bg-[#AB8FFF] dark:text-[#140A1E] dark:hover:bg-[#BCA4FF]'
              }`}
            >
              {isListening ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Mic className="h-[20px] w-[20px]" strokeWidth={2} />
              )}
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
