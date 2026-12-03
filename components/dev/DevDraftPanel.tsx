"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import styles from "./DevTools.module.css";

type Action = "expire" | "bots_on" | "bots_off" | "bot_delay";
const DELAYS = [15, 3, 0] as const;

/** Dev only, seed leagues only: expire the running turns, and seed-player bots. */
export function DevDraftPanel({
  leagueId,
  bots,
  botSeconds = 0,
}: {
  leagueId: string;
  bots: boolean;
  botSeconds?: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<Action | null>(null);

  async function run(action: Action, seconds?: number) {
    setBusy(action);
    try {
      const res = await fetch("/api/dev/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          seconds === undefined
            ? { leagueId, action }
            : { leagueId, action, seconds },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as { picks?: number };
      if (res.ok) {
        toast.show(`Done. ${data.picks ?? 0} auto-pick(s).`, "success");
        router.refresh();
      } else {
        toast.show("That did not work.", "danger");
      }
    } catch {
      toast.show("That did not work.", "danger");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={styles.stack}>
      <div className={styles.row}>
        <Button
          variant="secondary"
          loading={busy === "expire"}
          disabled={busy !== null}
          onClick={() => run("expire")}
        >
          Expire current turns
        </Button>
        <Button
          variant="secondary"
          loading={busy === "bots_on" || busy === "bots_off"}
          disabled={busy !== null}
          onClick={() => run(bots ? "bots_off" : "bots_on")}
        >
          {bots ? "Bots off" : "Bots on"}
        </Button>
      </div>
      <Select
        label="Bot pick delay"
        value={String(botSeconds)}
        disabled={busy !== null}
        onChange={(e) => run("bot_delay", Number(e.target.value))}
        options={DELAYS.map((d) => ({
          value: String(d),
          label:
            d === 0
              ? "Instant (fast-forward)"
              : d === 15
                ? "15 seconds (realistic)"
                : "3 seconds",
        }))}
      />
      <p className={styles.muted}>
        Bots{" "}
        {bots
          ? "are on: seed players pick from their queues after the delay above."
          : "are off."}
      </p>
    </div>
  );
}
