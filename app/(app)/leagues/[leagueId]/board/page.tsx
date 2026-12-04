import { notFound } from "next/navigation";
import { BoardCard } from "@/components/boards/BoardCard";
import { BoardHeader } from "@/components/boards/BoardHeader";
import { PlayerSelect } from "@/components/boards/PlayerSelect";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getSessionUser } from "@/lib/auth/session";
import { getBoard, getBoardOwners } from "@/lib/boards/read";
import { getLeague, listMembers } from "@/lib/leagues/read";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

/** A player's board: yours by default, anyone's with `?player=`. Members only. */
export default async function BoardPage({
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
  const members = await listMembers(leagueId);
  if (!members.some((m) => m.userId === user.id)) notFound();

  if (league.status !== "in_progress") {
    return (
      <>
        <PageHeader title="Board" subtitle={league.name} />
        <EmptyState
          title="Boards are not ready yet"
          message="Every player's board is built the moment the draft ends."
          action={
            league.status === "drafting" ? (
              <ButtonLink href={`/leagues/${leagueId}/draft`}>
                Go to the draft room
              </ButtonLink>
            ) : undefined
          }
        />
      </>
    );
  }

  const owners = await getBoardOwners(leagueId);
  const players = members.filter((m) => owners.has(m.userId));
  const asked = Array.isArray(raw.player) ? raw.player[0] : raw.player;
  const shown =
    players.find((p) => p.userId === asked) ??
    players.find((p) => p.userId === user.id) ??
    players[0];
  const squares = shown ? await getBoard(leagueId, shown.userId) : [];

  return (
    <>
      <PageHeader title="Board" subtitle={league.name} />
      <div className={styles.stack}>
        {players.length > 1 && shown ? (
          <div className={styles.picker}>
            <PlayerSelect
              players={players}
              value={shown.userId}
              viewerId={user.id}
            />
          </div>
        ) : null}
        {shown && squares.length > 0 ? (
          <BoardHeader
            leagueId={leagueId}
            leagueName={league.name}
            playerName={shown.displayName}
            playerId={shown.userId}
            isViewer={shown.userId === user.id}
          />
        ) : null}
        {shown && squares.length > 0 ? (
          <BoardCard
            squares={squares}
            owner={
              shown.userId === user.id
                ? "Your board"
                : `${shown.displayName}’s board`
            }
          />
        ) : (
          <EmptyState title="No board" message="This player has no board." />
        )}
      </div>
    </>
  );
}
