"use client";
import { QueueList } from "@/components/queue/QueueList";
import { Button } from "@/components/ui/Button";
import type { RoomSnapshot, RoomSquare } from "@/lib/draftRoom/types";

/**
 * Your queue in the draft room: drag and Move as on the queue page, plus Draft on each
 * row (on your turn). Keyed by the set of squares, so a reorder keeps the list as it
 * is, while a pick or an add starts it over from the room's order.
 */
export function RoomQueue({
  leagueId,
  state,
  canDraft,
  onDraft,
  onOrderChange,
}: {
  leagueId: string;
  state: RoomSnapshot;
  canDraft: boolean;
  onDraft: (square: RoomSquare) => void;
  onOrderChange: (order: string[]) => void;
}) {
  const byId = new Map(state.pool.map((s) => [s.id, s]));
  const items = state.queue
    .map((id) => byId.get(id))
    .filter((s): s is RoomSquare => s !== undefined);
  const key = [...state.queue].sort().join(",");
  return (
    <QueueList
      key={key}
      leagueId={leagueId}
      items={items}
      editable={state.status === "drafting"}
      poolHref="#pool"
      onOrderChange={onOrderChange}
      rowAction={(item) => (
        <Button
          size="sm"
          disabled={!canDraft}
          aria-label={`Draft: ${item.text}`}
          onClick={() => onDraft(item as RoomSquare)}
        >
          Draft
        </Button>
      )}
    />
  );
}
