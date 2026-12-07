import type { ToolDefinition, ToolId } from '../types/wopy';

export const ALL_TOOLS: ToolDefinition[] = [
  { id: 'chat', label: 'Chat', lockedPinned: true },
  { id: 'libreta', label: 'Libreta' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'inventario', label: 'Inventario' },
  { id: 'notas', label: 'Notas' },
  { id: 'tienda', label: 'Tienda' },
  { id: 'agentes', label: 'Agentes' },
  { id: 'conocimiento', label: 'Conocimiento' },
  { id: 'campanas', label: 'Campañas' },
  { id: 'canales', label: 'Canales' },
];

export const DEFAULT_PINNED_IDS: ToolId[] = [
  'chat',
  'libreta',
  'clientes',
  'inventario',
  'notas',
];

const VALID_TOOL_IDS = new Set<ToolId>(ALL_TOOLS.map((t) => t.id));

export function normalizePinnedIds(raw: unknown): ToolId[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_PINNED_IDS];
  }

  const seen = new Set<ToolId>();
  const result: ToolId[] = ['chat'];
  seen.add('chat');

  for (const item of raw) {
    if (typeof item === 'string') {
      const migrated = item === 'productos' ? 'inventario' : item;
      if (VALID_TOOL_IDS.has(migrated as ToolId)) {
        const id = migrated as ToolId;
        if (!seen.has(id)) {
          seen.add(id);
          result.push(id);
        }
      }
    }
  }

  return result;
}

export function toggleToolPin(pinnedIds: ToolId[], toolId: ToolId): ToolId[] {
  const normalized = normalizePinnedIds(pinnedIds);

  if (toolId === 'chat') {
    return normalized;
  }

  if (normalized.includes(toolId)) {
    return normalized.filter((id) => id !== toolId);
  }

  return [...normalized, toolId];
}

export function splitToolsByPinned(pinnedIds: ToolId[]): {
  favorites: ToolDefinition[];
  tools: ToolDefinition[];
} {
  const normalized = normalizePinnedIds(pinnedIds);
  const pinnedSet = new Set<ToolId>(normalized);

  const favorites = ALL_TOOLS.filter((tool) => pinnedSet.has(tool.id));
  const tools = ALL_TOOLS.filter((tool) => !pinnedSet.has(tool.id));

  return { favorites, tools };
}

export function getGreetingFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return 'Mónica';
  const first = trimmed.split(/\s+/)[0] || 'Mónica';
  if (first.toLowerCase() === 'monica') {
    return 'Mónica';
  }
  return first;
}
