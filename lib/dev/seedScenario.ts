import "server-only";
import { randomUUID } from "node:crypto";
import { withTransaction } from "@/lib/db/server";
import { createLeague } from "@/lib/leagues/queries";
import { insertSubmissions, recordImport } from "@/lib/pool/queries";
import {
  planFor,
  seedPoolRows,
  seedQueueOrder,
  totalMembers,
} from "./scenarios";
import {
  devAdvance,
  setDevBotSeconds,
  settleLeague,
  type BotDelay,
} from "@/lib/draft/engine.server";
import { startDraft } from "@/lib/draft/start";
import { demoSquares } from "./demoSquares";
import { insertSeedEvents } from "./seedEvents";
import { insertSeedQueue } from "./seedQueue";
import { ensureSeedUsers } from "./seedUsers";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Build one scenario league for `viewerId`. Uses the real tables and triggers, so
 * it cannot make a state the app could not reach. Returns the new league id, or
 * `null` for an unknown scenario.
 */
export async function seedScenario(
  viewerId: string,
  scenario: string,
): Promise<string | null> {
  const plan = planFor(scenario);
  if (plan === null) return null;

  const fakes = await ensureSeedUsers(plan.fakeMembers);
  const adminId = plan.fakeAdmin ? fakes[0] : viewerId;
  // Everyone besides the admin joins as a regular member.
  const others = plan.fakeAdmin ? [viewerId, ...fakes.slice(1)] : fakes;
  const draftAt =
    plan.draftAtOffsetDays === null
      ? null
      : new Date(Date.now() + plan.draftAtOffsetDays * DAY_MS).toISOString();

  return withTransaction(async (tx) => {
    const { id } = await createLeague(tx, {
      name: plan.leagueName,
      draftAt,
      userId: adminId,
      requestId: randomUUID(),
      seedScenario: scenario,
    });
    if (others.length > 0) {
      await tx.query(
        `insert into public.league_members (league_id, user_id, role)
         select $1, u, 'member' from unnest($2::uuid[]) as u`,
        [id, others],
      );
    }
    if (plan.poolSubmissions > 0) {
      const rows = seedPoolRows(plan.poolSubmissions, demoSquares());
      const record = await recordImport(tx, id, randomUUID(), rows.length);
      const submissionIds = await insertSubmissions(
        tx,
        id,
        record.importId,
        rows,
      );
      // Queues: you first, then each seed player, each in a different scrambled order.
      const owners = [
        { userId: viewerId, size: plan.viewerQueueSize },
        ...fakes.map((userId) => ({ userId, size: plan.fakeQueueSize })),
      ];
      for (const [salt, owner] of owners.entries()) {
        const picks = seedQueueOrder(
          submissionIds.length,
          owner.size,
          salt + 1,
        );
        await insertSeedQueue(
          tx,
          id,
          owner.userId,
          picks.map((index) => submissionIds[index]),
        );
      }
    }
    // Before the start: seeded events assume an empty log (seq 1 to count).
    if (plan.eventCount > 0) {
      await insertSeedEvents(tx, id, plan.eventCount, [adminId, ...others]);
    }
    if (plan.groupCount !== 1 || plan.pickSeconds !== 60) {
      await tx.query(
        `update public.leagues set group_count = $2, pick_seconds = $3 where id = $1`,
        [id, plan.groupCount, plan.pickSeconds],
      );
    }
    if (plan.startDraft) {
      await startDraft(tx, id, adminId, {
        members: totalMembers(plan),
        groupCount: plan.groupCount,
      });
      const perGroup = Math.floor(totalMembers(plan) / plan.groupCount);
      if (plan.advanceRounds > 0) {
        await devAdvance(tx, id, plan.advanceRounds * perGroup);
      }
      if (plan.expireTurns) {
        await tx.query(
          `update public.draft_clocks set deadline = now() - interval '1 second'
            where league_id = $1 and finished_at is null`,
          [id],
        );
      }
      if (plan.devBots) {
        await tx.query(
          `update public.leagues set dev_bots = true where id = $1`,
          [id],
        );
      }
      // Fast-forward first (instant bots), then slow the bots down to their pace. The
      // delay also shortens a seed player's current turn, so nobody waits the full
      // timer for the first bot pick.
      if (plan.settleAfterSeed) await settleLeague(tx, id);
      if (plan.devBotSeconds > 0) {
        await setDevBotSeconds(tx, id, plan.devBotSeconds as BotDelay);
      }
    }
    return id;
  });
}
