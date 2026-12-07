import test from 'node:test';
import assert from 'node:assert/strict';
import type { ChecklistNoteItem, NoteGroup } from '../types/wopy';
import {
  findNoteGroupByTitle,
  getNoteGroupProgress,
  normalizeItemTextList,
  sortNoteGroups,
  sortNoteItemsForDisplay,
} from './notesLogic';

function makeItem(
  overrides: Partial<ChecklistNoteItem> & { id: string; text: string }
): ChecklistNoteItem {
  return {
    groupId: 'grp_1',
    isCompleted: false,
    position: 0,
    createdAt: '2026-12-06T10:00:00.000Z',
    ...overrides,
  };
}

test('sortNoteItemsForDisplay places pending items first and completed items at the bottom', () => {
  const items = [
    makeItem({ id: 'i1', text: 'Completado primero', isCompleted: true, position: 0 }),
    makeItem({ id: 'i2', text: 'Pendiente segundo', isCompleted: false, position: 2 }),
    makeItem({ id: 'i3', text: 'Pendiente primero', isCompleted: false, position: 1 }),
    makeItem({ id: 'i4', text: 'Completado segundo', isCompleted: true, position: 3 }),
  ];

  const sorted = sortNoteItemsForDisplay(items);
  assert.deepEqual(
    sorted.map((i) => i.id),
    ['i3', 'i2', 'i1', 'i4']
  );
});

test('getNoteGroupProgress formats completed/total listos label accurately', () => {
  const group: NoteGroup = {
    id: 'grp_1',
    title: 'Centro Comercial',
    position: 0,
    createdAt: '2026-12-06T10:00:00.000Z',
    items: [
      makeItem({ id: '1', text: '5 pantalones negros', isCompleted: true }),
      makeItem({ id: '2', text: '3 blusas', isCompleted: false }),
      makeItem({ id: '3', text: 'Bolsas', isCompleted: true }),
    ],
  };

  const progress = getNoteGroupProgress(group);
  assert.equal(progress.completed, 2);
  assert.equal(progress.total, 3);
  assert.equal(progress.label, '2/3 listos');
});

test('findNoteGroupByTitle matches accent-insensitively and ignores list prefixes', () => {
  const groups: NoteGroup[] = [
    {
      id: 'grp_cc',
      title: 'Centro Comercial',
      position: 0,
      createdAt: '2026-12-06T10:00:00.000Z',
      items: [],
    },
    {
      id: 'grp_super',
      title: 'Supermercado',
      position: 1,
      createdAt: '2026-12-06T10:01:00.000Z',
      items: [],
    },
  ];

  assert.equal(findNoteGroupByTitle(groups, 'lista del centro comercial')?.id, 'grp_cc');
  assert.equal(findNoteGroupByTitle(groups, 'supermercado')?.id, 'grp_super');
  assert.equal(findNoteGroupByTitle(groups, 'Ferretería'), undefined);
});

test('sortNoteGroups orders groups by position and sorts nested items', () => {
  const groups: NoteGroup[] = [
    {
      id: 'g2',
      title: 'Encargos',
      position: 2,
      createdAt: '2026-12-06T10:02:00.000Z',
      items: [
        makeItem({ id: 'a', groupId: 'g2', text: 'Done', isCompleted: true, position: 0 }),
        makeItem({ id: 'b', groupId: 'g2', text: 'Todo', isCompleted: false, position: 1 }),
      ],
    },
    {
      id: 'g1',
      title: 'Centro Comercial',
      position: 1,
      createdAt: '2026-12-06T10:00:00.000Z',
      items: [],
    },
  ];

  const sorted = sortNoteGroups(groups);
  assert.deepEqual(
    sorted.map((g) => g.id),
    ['g1', 'g2']
  );
  assert.deepEqual(
    sorted[1].items.map((i) => i.id),
    ['b', 'a']
  );
});

test('normalizeItemTextList cleans bullets and whitespace', () => {
  assert.deepEqual(
    normalizeItemTextList(['- 5 pantalones   negros ', '  ', '* 3 blusas']),
    ['5 pantalones negros', '3 blusas']
  );
});
