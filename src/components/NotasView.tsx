import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ListChecks,
  Menu,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteGroup } from '../types/wopy';
import {
  HEADER_ICON_BUTTON_CLASS,
  MAIN_CARD_BORDER_CLASS,
} from '../utils/cardStyles';
import {
  getNoteGroupProgress,
  sortNoteGroups,
  sortNoteItemsForDisplay,
} from '../utils/notesLogic';

interface NotasViewProps {
  noteGroups: NoteGroup[];
  onOpenMenu: () => void;
  onCreateGroup: (title: string) => Promise<NoteGroup | void>;
  onRenameGroup: (groupId: string, nextTitle: string) => Promise<void>;
  onDeleteGroup: (groupId: string) => Promise<void>;
  onCreateItem: (groupId: string, text: string) => Promise<void>;
  onToggleItem: (itemId: string, nextCompleted: boolean) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onClearCompleted: (groupId: string) => Promise<void>;
}

export const NotasView: React.FC<NotasViewProps> = ({
  noteGroups,
  onOpenMenu,
  onCreateGroup,
  onRenameGroup,
  onDeleteGroup,
  onCreateItem,
  onToggleItem,
  onDeleteItem,
  onClearCompleted,
}) => {
  const orderedGroups = useMemo(() => sortNoteGroups(noteGroups), [noteGroups]);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const first = orderedGroups[0]?.id;
    return first ? new Set([first]) : new Set();
  });

  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(
    null
  );

  const [itemDrafts, setItemDrafts] = useState<Record<string, string>>({});
  const [submittingGroupItemId, setSubmittingGroupItemId] = useState<string | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement | null>(null);
  const itemInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (isCreatingGroup) {
      createInputRef.current?.focus();
    }
  }, [isCreatingGroup]);

  useEffect(() => {
    if (orderedGroups.length === 1 && expandedIds.size === 0) {
      setExpandedIds(new Set([orderedGroups[0].id]));
    }
  }, [orderedGroups, expandedIds.size]);

  const toggleGroupExpanded = (groupId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const handleSubmitCreateGroup = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newGroupTitle.trim();
    if (!cleaned || isSavingGroup) return;

    setIsSavingGroup(true);
    setActionError(null);
    try {
      const created = await onCreateGroup(cleaned);
      setNewGroupTitle('');
      setIsCreatingGroup(false);
      if (created?.id) {
        setExpandedIds((prev) => new Set([...prev, created.id]));
        window.setTimeout(() => {
          itemInputRefs.current[created.id]?.focus();
        }, 60);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo crear la lista.'
      );
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleSaveRename = async (groupId: string) => {
    const cleaned = editingTitle.trim();
    if (!cleaned) {
      setEditingGroupId(null);
      return;
    }
    setActionError(null);
    try {
      await onRenameGroup(groupId, cleaned);
      setEditingGroupId(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo renombrar la lista.'
      );
    }
  };

  const handleConfirmDeleteGroup = async (groupId: string) => {
    setActionError(null);
    try {
      await onDeleteGroup(groupId);
      setConfirmDeleteGroupId(null);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.delete(groupId);
        return next;
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo eliminar la lista.'
      );
    }
  };

  const handleSubmitNewItem = async (
    event: React.FormEvent,
    groupId: string
  ) => {
    event.preventDefault();
    const draft = (itemDrafts[groupId] ?? '').trim();
    if (!draft || submittingGroupItemId === groupId) return;

    setSubmittingGroupItemId(groupId);
    setActionError(null);
    try {
      await onCreateItem(groupId, draft);
      setItemDrafts((prev) => ({ ...prev, [groupId]: '' }));
      window.setTimeout(() => {
        itemInputRefs.current[groupId]?.focus();
      }, 20);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'No se pudo agregar el artículo.'
      );
    } finally {
      setSubmittingGroupItemId(null);
    }
  };

  return (
    <div
      data-testid="view-notas"
      className="relative flex h-full w-full flex-col bg-[#F4F4F5] text-[#18181B] dark:bg-[#111115] dark:text-[#F4F4F5]"
    >
      {/* Top Header */}
      <header className="sticky top-0 z-20 shrink-0 bg-[#F4F4F5]/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm dark:bg-[#111115]/95">
        <div className="relative mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-3 sm:px-5">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Abrir menú"
            data-testid="notas-menu-button"
            className={HEADER_ICON_BUTTON_CLASS}
          >
            <Menu className="h-[20px] w-[20px]" strokeWidth={2} />
          </button>

          <h1 className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-[18px] font-bold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Notas
          </h1>

          <div className="h-10 w-10" aria-hidden="true" />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-2 pb-20 sm:px-6">
        <div className="mx-auto w-full max-w-2xl space-y-3.5">
          {/* Create Group CTA / Inline Creation Card */}
          {!isCreatingGroup ? (
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setIsCreatingGroup(true);
              }}
              data-testid="create-note-group-button"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1C1C1C] px-4 py-3.5 text-[14.5px] font-semibold text-white shadow-sm transition-colors hover:bg-[#2B2B2B] active:bg-[#111111] focus-visible:outline-2 focus-visible:outline-[#7C5CFC] dark:bg-[#F4F4F5] dark:text-[#18181B] dark:hover:bg-white"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.2} />
              <span>Crear nueva lista / agrupación</span>
            </button>
          ) : (
            <form
              onSubmit={handleSubmitCreateGroup}
              data-testid="create-note-group-form"
              className={`rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white p-3.5 shadow-2xs dark:bg-[#19191F]`}
            >
              <label
                htmlFor="new-note-group-title"
                className="mb-2 block text-[13px] font-semibold text-[#18181B] dark:text-[#F4F4F5]"
              >
                Nombre de la nueva lista
              </label>
              <input
                ref={createInputRef}
                id="new-note-group-title"
                type="text"
                value={newGroupTitle}
                onChange={(e) => setNewGroupTitle(e.target.value)}
                placeholder="Ej: Centro Comercial, Supermercado, Encargos"
                data-testid="new-note-group-input"
                className="w-full rounded-xl border border-[#DFDCE6] bg-[#FAFAFC] px-3.5 py-2.5 text-[14.5px] text-[#18181B] placeholder:text-[#9A96A3] focus:border-[#1C1C1C]/80 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:placeholder:text-[#71717A]"
              />
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingGroup(false);
                    setNewGroupTitle('');
                  }}
                  className="rounded-xl px-3.5 py-2 text-[13px] font-medium text-[#52525B] hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newGroupTitle.trim() || isSavingGroup}
                  data-testid="submit-new-note-group-button"
                  className="rounded-xl bg-[#1C1C1C] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F4F4F5] dark:text-[#18181B]"
                >
                  {isSavingGroup ? 'Creando...' : 'Crear lista'}
                </button>
              </div>
            </form>
          )}

          {actionError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-[13px] font-medium text-[#B91C1C] dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {actionError}
            </div>
          )}

          {/* Empty State */}
          {orderedGroups.length === 0 ? (
            <div
              data-testid="notas-empty-state"
              className="rounded-2xl border border-dashed border-[#D4D4D8] bg-white/70 px-5 py-9 text-center dark:border-white/15 dark:bg-[#19191F]/60"
            >
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F4F5] text-[#52525B] dark:bg-white/10 dark:text-[#D4D4D8]">
                <ListChecks className="h-5 w-5" strokeWidth={1.85} />
              </div>
              <p className="text-[15px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Aún no tienes listas en Notas
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                Crea agrupaciones como Centro Comercial, Supermercado o Encargos,
                o pídeselo directamente a Wopy en el chat.
              </p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="notas-groups-list">
              {orderedGroups.map((group) => {
                const isExpanded = expandedIds.has(group.id);
                const isEditing = editingGroupId === group.id;
                const isConfirmingDelete = confirmDeleteGroupId === group.id;
                const progress = getNoteGroupProgress(group);
                const sortedItems = sortNoteItemsForDisplay(group.items);
                const allDone =
                  progress.total > 0 && progress.completed === progress.total;

                return (
                  <section
                    key={group.id}
                    data-testid={`note-group-card-${group.id}`}
                    className={`overflow-hidden rounded-2xl ${MAIN_CARD_BORDER_CLASS} bg-white shadow-2xs dark:bg-[#19191F]`}
                  >
                    {/* Accordion Header Row */}
                    <div className="flex items-center gap-1.5 px-3.5 py-3">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveRename(group.id);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingGroupId(null);
                              }
                            }}
                            aria-label="Nuevo nombre de lista"
                            data-testid={`rename-group-input-${group.id}`}
                            className="min-w-0 flex-1 rounded-xl border border-[#1C1C1C]/50 bg-[#FAFAFC] px-3 py-1.5 text-[15px] font-semibold text-[#18181B] focus:outline-none dark:border-white/30 dark:bg-white/5 dark:text-[#F4F4F5]"
                          />
                          <button
                            type="submit"
                            aria-label="Guardar nombre"
                            data-testid={`save-rename-group-${group.id}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C1C1C] text-white hover:bg-[#2B2B2B] dark:bg-[#F4F4F5] dark:text-[#18181B]"
                          >
                            <Check className="h-4 w-4" strokeWidth={2.2} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGroupId(null)}
                            aria-label="Cancelar edición"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#71717A] hover:bg-zinc-100 dark:hover:bg-white/10"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => toggleGroupExpanded(group.id)}
                            aria-expanded={isExpanded}
                            data-testid={`note-group-toggle-${group.id}`}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-[#7C5CFC] rounded-lg py-0.5"
                          >
                            <ChevronDown
                              className={`h-[18px] w-[18px] shrink-0 text-[#71717A] transition-transform duration-150 dark:text-[#A1A1AA] ${
                                isExpanded ? 'rotate-180' : ''
                              }`}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                              {group.title}
                            </span>
                            <span
                              data-testid={`note-group-progress-${group.id}`}
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums whitespace-nowrap ${
                                allDone
                                  ? 'bg-[#DCFCE7] text-[#166534] dark:bg-emerald-500/20 dark:text-emerald-300'
                                  : 'bg-[#F4F4F5] text-[#52525B] dark:bg-white/10 dark:text-[#D4D4D8]'
                              }`}
                            >
                              {progress.label}
                            </span>
                          </button>

                          {!isConfirmingDelete ? (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGroupId(group.id);
                                  setEditingTitle(group.title);
                                  setConfirmDeleteGroupId(null);
                                }}
                                aria-label={`Renombrar ${group.title}`}
                                data-testid={`rename-group-button-${group.id}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-zinc-100 hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:bg-white/10 dark:hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.9} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGroupId(group.id)}
                                aria-label={`Eliminar ${group.title}`}
                                data-testid={`delete-group-button-${group.id}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#71717A] transition-colors hover:bg-rose-50 hover:text-[#DC2626] dark:text-[#A1A1AA] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleConfirmDeleteGroup(group.id)
                                }
                                data-testid={`confirm-delete-group-${group.id}`}
                                className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#B91C1C]"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGroupId(null)}
                                className="rounded-lg px-2 py-1 text-[11.5px] font-medium text-[#52525B] hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-white/10"
                              >
                                No
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Accordion Body */}
                    {isExpanded && (
                      <div
                        data-testid={`note-group-body-${group.id}`}
                        className="border-t border-zinc-200/80 px-3.5 pt-3 pb-3.5 dark:border-white/10"
                      >
                        {/* Quick Add Item Form */}
                        <form
                          onSubmit={(e) => void handleSubmitNewItem(e, group.id)}
                          className="flex items-center gap-2"
                        >
                          <input
                            ref={(el) => {
                              itemInputRefs.current[group.id] = el;
                            }}
                            type="text"
                            value={itemDrafts[group.id] ?? ''}
                            onChange={(e) =>
                              setItemDrafts((prev) => ({
                                ...prev,
                                [group.id]: e.target.value,
                              }))
                            }
                            placeholder="+ Agregar artículo..."
                            aria-label={`Agregar artículo a ${group.title}`}
                            data-testid={`add-item-input-${group.id}`}
                            className="min-w-0 flex-1 rounded-xl border border-[#DFDCE6] bg-[#FAFAFC] px-3 py-2 text-[14px] text-[#18181B] placeholder:text-[#9A96A3] focus:border-[#1C1C1C]/70 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-[#F4F4F5] dark:placeholder:text-[#71717A]"
                          />
                          <button
                            type="submit"
                            disabled={
                              !(itemDrafts[group.id] ?? '').trim() ||
                              submittingGroupItemId === group.id
                            }
                            aria-label={`Añadir a ${group.title}`}
                            data-testid={`add-item-submit-${group.id}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1C1C1C] text-white transition-colors hover:bg-[#2B2B2B] disabled:cursor-not-allowed disabled:opacity-35 dark:bg-[#F4F4F5] dark:text-[#18181B]"
                          >
                            <Plus className="h-4 w-4" strokeWidth={2.2} />
                          </button>
                        </form>

                        {/* Sublist Items */}
                        {sortedItems.length === 0 ? (
                          <p className="mt-3 text-center text-[12.5px] text-[#9A96A3] dark:text-[#71717A]">
                            Lista vacía. Agrega artículos arriba.
                          </p>
                        ) : (
                          <ul
                            className="mt-2.5 divide-y divide-zinc-100 dark:divide-white/8"
                            data-testid={`note-items-list-${group.id}`}
                          >
                            {sortedItems.map((item) => (
                              <li
                                key={item.id}
                                data-testid={`note-item-row-${item.id}`}
                                className="flex items-center justify-between gap-2 py-2 first:pt-1 last:pb-0.5"
                              >
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={item.isCompleted}
                                  aria-label={
                                    item.isCompleted
                                      ? `Desmarcar ${item.text}`
                                      : `Completar ${item.text}`
                                  }
                                  data-testid={`note-item-checkbox-${item.id}`}
                                  onClick={() =>
                                    void onToggleItem(item.id, !item.isCompleted)
                                  }
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#7C5CFC] rounded-lg py-0.5"
                                >
                                  <span
                                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                      item.isCompleted
                                        ? 'border-[#1C1C1C] bg-[#1C1C1C] text-white dark:border-[#F4F4F5] dark:bg-[#F4F4F5] dark:text-[#18181B]'
                                        : 'border-[#C4C0CE] bg-white dark:border-white/30 dark:bg-transparent'
                                    }`}
                                  >
                                    {item.isCompleted && (
                                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                    )}
                                  </span>
                                  <span
                                    className={`min-w-0 flex-1 break-words text-[14.5px] transition-opacity ${
                                      item.isCompleted
                                        ? 'text-[#71717A] line-through opacity-50 dark:text-[#A1A1AA]'
                                        : 'text-[#18181B] dark:text-[#F4F4F5]'
                                    }`}
                                  >
                                    {item.text}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void onDeleteItem(item.id)}
                                  aria-label={`Eliminar artículo ${item.text}`}
                                  data-testid={`delete-item-button-${item.id}`}
                                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#9A96A3] transition-colors hover:bg-zinc-100 hover:text-[#DC2626] dark:text-[#71717A] dark:hover:bg-white/10 dark:hover:text-rose-300"
                                >
                                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        {progress.completed > 0 && (
                          <div className="mt-3 flex justify-end border-t border-zinc-100 pt-2.5 dark:border-white/8">
                            <button
                              type="button"
                              onClick={() => void onClearCompleted(group.id)}
                              data-testid={`clear-completed-${group.id}`}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#71717A] transition-colors hover:bg-zinc-100 hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Trash2 className="h-3 w-3" strokeWidth={1.9} />
                              <span>
                                Limpiar completados ({progress.completed})
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
