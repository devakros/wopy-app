import type { ToolId } from '../types/wopy';

export type AppRoute =
  | 'chat'
  | 'drawer'
  | `tool:${Exclude<ToolId, 'chat'>}`
  | `customer:${string}`
  | 'settings'
  | 'settings:account'
  | 'settings:notifications'
  | 'settings:theme';

export interface NavEntry {
  key: string;
  route: AppRoute;
  silentExit?: boolean;
}

export const INITIAL_NAV_STACK: NavEntry[] = [{ key: 'root_chat', route: 'chat' }];

export function toolIdToRoute(toolId: ToolId): AppRoute {
  if (toolId === 'chat') return 'chat';
  return `tool:${toolId}`;
}

export function routeToActiveTool(route: AppRoute): ToolId {
  if (route.startsWith('tool:')) {
    return route.slice(5) as ToolId;
  }
  return 'chat';
}

export function getActiveToolFromStack(stack: NavEntry[]): ToolId {
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const r = stack[i].route;
    if (r === 'chat') return 'chat';
    if (r.startsWith('tool:')) return routeToActiveTool(r);
  }
  return 'chat';
}

export function pushStackEntry(
  stack: NavEntry[],
  route: AppRoute,
  key: string
): NavEntry[] {
  if (stack.length > 0 && stack[stack.length - 1].route === route) {
    return stack;
  }
  return [...stack, { key, route }];
}

export function popStackEntry(stack: NavEntry[]): NavEntry[] {
  if (stack.length <= 1) return stack;
  return stack.slice(0, -1);
}

export function markDrawersSilentAndPush(
  stack: NavEntry[],
  route: AppRoute,
  key: string
): NavEntry[] {
  const marked = stack.map((entry) =>
    entry.route === 'drawer' ? { ...entry, silentExit: true } : entry
  );
  return pushStackEntry(marked, route, key);
}

export function stripSilentDrawersBelowTop(stack: NavEntry[]): NavEntry[] {
  if (stack.length <= 2) return stack;
  const top = stack[stack.length - 1];
  const below = stack
    .slice(0, -1)
    .filter((entry) => !(entry.route === 'drawer' && entry.silentExit));
  if (below.length === stack.length - 1) return stack;
  return [...below, top];
}

export function preparePopToRoot(stack: NavEntry[]): NavEntry[] {
  if (stack.length <= 1) return stack;
  const root = stack[0];
  const top = stack[stack.length - 1];
  if (stack.length === 2) {
    return [root];
  }
  // Mark middle layers silentExit so only the top visible layer animates out
  return stack.map((entry, idx) =>
    idx > 0 && idx < stack.length - 1
      ? { ...entry, silentExit: true }
      : entry
  );
}
