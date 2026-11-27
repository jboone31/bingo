"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { myGroupOf, turnState } from "@/lib/draftRoom/select";
import type { RoomSnapshot, RoomSquare } from "@/lib/draftRoom/types";
import { reasonMessage } from "@/lib/leagues/messages";
import styles from "./DraftRoom.module.css";

/**
 * "Draft this square?" Sends the pick for your group's current pick number. If your
 * turn ends while it is open, it closes and says what happened. A refusal closes it
 * with the reason and re-reads the room.
 */
export function DraftConfirm({
  leagueId,
  state,
  viewerId,
  square,
  onClose,
  resync,
}: {
  leagueId: string;
  state: RoomSnapshot;
  viewerId: string;
  square: RoomSquare | null;
  onClose: () => void;
  resync: () => Promise<void>;
}) {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const pickNumber = useRef<number | null>(null);
  const group = myGroupOf(state);
  const turn = turnState(state, viewerId);

  // Remember which pick this dialog is for, when it opens.
  useEffect(() => {
    pickNumber.current = square && group ? group.nextPick : null;
    // Only when a new square opens the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [square]);

  // The turn ended while the dialog was open (an auto-pick, or the timer).
  useEffect(() => {
    if (!square || pending || turn === "yours") return;
    const made = group?.picks.find((p) => p.pickNumber === pickNumber.current);
    toast.show(
      made?.auto
        ? "Your turn ended; the pick was made automatically."
        : "Your turn ended.",
      "info",
    );
    onClose();
  }, [square, pending, turn, group, toast, onClose]);

  async function confirm() {
    if (!square || pickNumber.current === null || pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/draft/pick`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          submissionId: square.id,
          pickNumber: pickNumber.current,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { reason?: string };
      if (res.ok) {
        toast.show(`You drafted \u201c${square.text}\u201d.`, "success");
      } else {
        toast.show(reasonMessage(data.reason), "danger");
        void resync();
      }
    } catch {
      toast.show(reasonMessage(undefined), "danger");
      void resync();
    } finally {
      setPending(false);
      onClose();
    }
  }

  return (
    <Dialog open={square !== null} onClose={onClose} title="Draft this square?">
      <p className={styles.confirmText}>{square?.text}</p>
      <div className={styles.row}>
        <Button loading={pending} onClick={confirm}>
          Draft it
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
      </div>
    </Dialog>
  );
}
