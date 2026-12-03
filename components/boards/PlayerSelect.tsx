"use client";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/Select";

/** Choose whose board to show; the choice is kept in the URL (`?player=`). */
export function PlayerSelect({
  players,
  value,
  viewerId,
}: {
  players: readonly { userId: string; displayName: string }[];
  value: string;
  viewerId: string;
}) {
  const router = useRouter();
  return (
    <Select
      label="Board"
      value={value}
      onChange={(e) =>
        router.replace(
          e.target.value === viewerId
            ? "?"
            : `?player=${encodeURIComponent(e.target.value)}`,
          { scroll: false },
        )
      }
      options={players.map((p) => ({
        value: p.userId,
        label: p.userId === viewerId ? `${p.displayName} (you)` : p.displayName,
      }))}
    />
  );
}
