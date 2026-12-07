import type { ChecklistNoteItem, NoteGroup } from '../types/wopy';
import { normalizeSearchText } from './debtLogic';

export function sortNoteItemsForDisplay(
  items: ChecklistNoteItem[]
): ChecklistNoteItem[] {
  return [...items].sort((a, b) => {
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function sortNoteGroups(groups: NoteGroup[]): NoteGroup[] {
  return [...groups]
    .sort((a, b) => {
      if (a.position !== b.position) {
        return a.position - b.position;
      }
      return a.createdAt.localeCompare(b.createdAt);
    })
    .map((group) => ({
      ...group,
      items: sortNoteItemsForDisplay(group.items),
    }));
}

export function getNoteGroupProgress(group: NoteGroup): {
  completed: number;
  total: number;
  label: string;
} {
  const total = group.items.length;
  const completed = group.items.filter((item) => item.isCompleted).length;
  return {
    completed,
    total,
    label: `${completed}/${total} listos`,
  };
}

function cleanGroupSearchHint(raw: string): string {
  return normalizeSearchText(raw)
    .replace(/^(la\s+)?lista\s+(del|de\s+la|de\s+los|de\s+las|de)\s+/i, '')
    .replace(/^notas?\s+(del|de\s+la|de)\s+/i, '')
    .replace(/^(agrupacion|grupo)\s+(del|de)\s+/i, '')
    .trim();
}

export function findNoteGroupByTitle(
  groups: NoteGroup[],
  query: string
): NoteGroup | undefined {
  const cleaned = cleanGroupSearchHint(query);
  if (!cleaned) return undefined;

  const exact = groups.find(
    (g) => cleanGroupSearchHint(g.title) === cleaned
  );
  if (exact) return exact;

  return groups.find((g) => {
    const normTitle = cleanGroupSearchHint(g.title);
    return (
      normTitle.includes(cleaned) ||
      cleaned.includes(normTitle)
    );
  });
}

export function normalizeGroupTitle(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed;
}

export function normalizeItemTextList(items: string[]): string[] {
  return items
    .map((item) => item.trim().replace(/^[-•*]\s*/, '').replace(/\s+/g, ' '))
    .filter((item) => item.length > 0);
}
