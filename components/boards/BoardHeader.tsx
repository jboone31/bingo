import { ButtonLink } from "@/components/ui/Button";
import styles from "./BoardHeader.module.css";

/** Whose board, the league, and the downloads (this board's PNG, the league's CSV). */
export function BoardHeader({
  leagueId,
  leagueName,
  playerName,
  playerId,
  isViewer,
}: {
  leagueId: string;
  leagueName: string;
  playerName: string;
  playerId: string;
  isViewer: boolean;
}) {
  return (
    <div className={styles.header}>
      <div>
        <p className={styles.league}>{leagueName}</p>
        <p className={styles.player}>
          {isViewer ? `${playerName} (you)` : playerName}
        </p>
      </div>
      <div className={styles.actions}>
        <ButtonLink
          href={`/api/leagues/${leagueId}/board/png${isViewer ? "" : `?player=${playerId}`}`}
          download
        >
          Download PNG
        </ButtonLink>
        <ButtonLink
          href={`/api/leagues/${leagueId}/results.csv`}
          variant="secondary"
          download
        >
          Download CSV
        </ButtonLink>
      </div>
    </div>
  );
}
