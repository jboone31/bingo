/**
 * Which tab of the draft room is open, remembered per browser so a reload mid-draft
 * does not send you back to the pool. Read with `useSyncExternalStore` (the server
 * and the hydration pass use "pool"; the saved tab appears right after).
 */
export type RoomTab = "pool" | "queue" | "picks" | "feed";

export const ROOM_TABS: readonly RoomTab[] = ["pool", "queue", "picks", "feed"];
export const DEFAULT_TAB: RoomTab = "pool";
const TAB_KEY = "bingo.draftRoom.tab";

const listeners = new Set<() => void>();
let fallback: RoomTab | null = null;

export function parseTab(value: unknown): RoomTab {
  return ROOM_TABS.find((tab) => tab === value) ?? DEFAULT_TAB;
}

export function readTab(): RoomTab {
  if (fallback !== null) return fallback;
  try {
    return parseTab(window.localStorage.getItem(TAB_KEY));
  } catch {
    return DEFAULT_TAB;
  }
}

/** For `useSyncExternalStore`: changes from this tab and from other windows. */
export function subscribeTab(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function saveTab(tab: RoomTab): void {
  try {
    window.localStorage.setItem(TAB_KEY, tab);
    fallback = null;
  } catch {
    // Private mode or storage disabled: the choice lasts for this page only.
    fallback = tab;
  }
  for (const listener of listeners) listener();
}
