import { notFound } from "next/navigation";
import { BigScreen } from "@/components/screen/BigScreen";
import styles from "@/components/screen/BigScreen.module.css";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSessionUser } from "@/lib/auth/session";
import { withTransaction } from "@/lib/db/server";
import { readRoomSnapshot } from "@/lib/draftRoom/snapshot";
import { getLeague } from "@/lib/leagues/read";
import { parseScreenGroup } from "@/lib/screen/view";

export const dynamic = "force-dynamic";

/** The big screen for a shared display. Members only. */
export default async function BigScreenPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { leagueId } = await params;
  const raw = await searchParams;
  const user = await getSessionUser();
  const league = await getLeague(leagueId);
  if (user === null || league === null) notFound();

  if (league.status === "pre_draft") {
    return (
      <main className={styles.screen}>
        <EmptyState
          title="The draft has not started"
          message="This screen goes live when the admin starts the draft."
          action={
            <ButtonLink href={`/leagues/${leagueId}`}>
              Back to the league
            </ButtonLink>
          }
        />
      </main>
    );
  }

  const snapshot = await withTransaction((tx) =>
    readRoomSnapshot(tx, leagueId, user.id),
  );
  if (snapshot === null) notFound();

  return (
    <BigScreen
      leagueId={leagueId}
      leagueName={league.name}
      viewerId={user.id}
      initial={snapshot}
      initialView={parseScreenGroup(
        raw.group,
        snapshot.groups.map((g) => g.number),
      )}
    />
  );
}
