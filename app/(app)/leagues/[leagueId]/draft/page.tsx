import { notFound } from "next/navigation";
import { DraftRoom } from "@/components/draftRoom/DraftRoom";
import styles from "@/components/draftRoom/DraftRoom.module.css";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSessionUser } from "@/lib/auth/session";
import { withTransaction } from "@/lib/db/server";
import { readRoomSnapshot } from "@/lib/draftRoom/snapshot";
import { getLeague } from "@/lib/leagues/read";

export const dynamic = "force-dynamic";

/** The draft room. Members only; always dark. */
export default async function DraftRoomPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const user = await getSessionUser();
  const league = await getLeague(leagueId);
  if (user === null || league === null) notFound();

  if (league.status === "pre_draft") {
    return (
      <div data-theme="dark" className={styles.centered}>
        <EmptyState
          title="The draft has not started"
          message="The room opens when the admin starts the draft."
          action={
            <ButtonLink href={`/leagues/${leagueId}`}>
              Back to the league
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const snapshot = await withTransaction((tx) =>
    readRoomSnapshot(tx, leagueId, user.id),
  );
  if (snapshot === null) notFound();

  return (
    <div data-theme="dark">
      <DraftRoom leagueId={leagueId} viewerId={user.id} initial={snapshot} />
    </div>
  );
}
