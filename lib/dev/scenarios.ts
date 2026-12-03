/**
 * Seed scenarios as data. Later features append entries (pool, queue and draft
 * states); the dev page and routes read this registry and need no changes.
 * Pure and client-safe.
 */
import {
  adminTransferred,
  draftDateChanged,
  joinCodeRegenerated,
  memberJoined,
  memberLeft,
  poolChanged,
} from "@/lib/events/payload";
import type { EventDraft } from "@/lib/events/types";

export interface ScenarioPlan {
  readonly leagueName: string;
  /** Your role in the new league. */
  readonly viewerRole: "admin" | "member";
  /** Seed players added besides you. When `fakeAdmin`, one of them is the admin. */
  readonly fakeMembers: number;
  readonly fakeAdmin: boolean;
  /** Days from now for the draft date, or `null` for none. */
  readonly draftAtOffsetDays: number | null;
  /** Generated pool submissions to add (F3). */
  readonly poolSubmissions: number;
  /** Squares in your queue (F4). Needs a pool at least this big. */
  readonly viewerQueueSize: number;
  /** Squares in each seed player's queue (F4). */
  readonly fakeQueueSize: number;
  /** League events to seed, oldest first, spread over the past (F5). */
  readonly eventCount: number;
  /** Draft groups (F6). */
  readonly groupCount: number;
  /** Seconds per pick (F6). */
  readonly pickSeconds: number;
  /** Start the draft through the real start code once the pool is in (F6). */
  readonly startDraft: boolean;
  /** Rounds to auto-pick in every group after the start (F7). Equal groups only. */
  readonly advanceRounds: number;
  /** Put every running deadline in the past after seeding (F7). */
  readonly expireTurns: boolean;
  /** Seed players pick at once from their queues (F7). */
  readonly devBots: boolean;
  /** Settle once after seeding, so bots pick up to the first real player's turn (F8). */
  readonly settleAfterSeed: boolean;
  /** Dev bot delay in seconds, 0, 3 or 10 (F9). 0: bots pick at once. */
  readonly devBotSeconds: number;
}

export interface Scenario {
  readonly label: string;
  readonly description: string;
  readonly plan: ScenarioPlan;
}

export const SCENARIOS: Readonly<Record<string, Scenario>> = {
  league_empty: {
    label: "Empty league",
    description: "Pre-draft. You are the admin and the only member.",
    plan: {
      leagueName: "[Seed] Empty league",
      viewerRole: "admin",
      fakeMembers: 0,
      fakeAdmin: false,
      draftAtOffsetDays: null,
      poolSubmissions: 0,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  league_with_players: {
    label: "League with players",
    description:
      "Pre-draft. You are the admin with 11 players and a draft date.",
    plan: {
      leagueName: "[Seed] League with players",
      viewerRole: "admin",
      fakeMembers: 11,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 0,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  league_full: {
    label: "Full league",
    description: "Pre-draft. You are the admin of a league at 100 players.",
    plan: {
      leagueName: "[Seed] Full league",
      viewerRole: "admin",
      fakeMembers: 99,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 0,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  league_with_pool: {
    label: "League with a pool",
    description:
      "Pre-draft. You are the admin with 11 players and 60 demo squares, 3 exact duplicates.",
    plan: {
      leagueName: "[Seed] League with a pool",
      viewerRole: "admin",
      fakeMembers: 11,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 60,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  pool_ready: {
    label: "Pool ready to start",
    description:
      "Pre-draft. You are the admin with 11 players and 300 squares, enough for one group of 12.",
    plan: {
      leagueName: "[Seed] Pool ready",
      viewerRole: "admin",
      fakeMembers: 11,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 300,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  queue_started: {
    label: "Queue started",
    description:
      "Pre-draft. As the League with a pool, plus 8 squares in your queue and 10 in each seed player's.",
    plan: {
      leagueName: "[Seed] Queue started",
      viewerRole: "admin",
      fakeMembers: 11,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 60,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  league_with_activity: {
    label: "League with activity",
    description:
      "Pre-draft. As the League with a pool (40 squares), plus 60 past events, so the activity list shows its 50-event limit. The events are sample noise, not a record of what the data really did.",
    plan: {
      leagueName: "[Seed] League with activity",
      viewerRole: "admin",
      fakeMembers: 11,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 40,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 60,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  ready_three_groups: {
    label: "Ready: three groups",
    description:
      "Pre-draft. You are the admin with 14 players (15 in all), 3 groups and 125 squares: exactly enough to start.",
    plan: {
      leagueName: "[Seed] Ready, three groups",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 125,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  pool_short: {
    label: "Pool too small",
    description:
      "Pre-draft. You are the admin with 14 players (15 in all), 1 group and 100 of the 375 squares needed, so Start is blocked.",
    plan: {
      leagueName: "[Seed] Pool too small",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 7,
      poolSubmissions: 100,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  draft_started: {
    label: "Draft started",
    description:
      "Drafting. As Ready: three groups, then started by the real start code. Queues of 8 for you and 10 for each seed player. No clock until F7.",
    plan: {
      leagueName: "[Seed] Draft started",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  draft_mid: {
    label: "Draft: mid-way, bots on",
    description:
      "Drafting. 15 players in 3 groups, 2 rounds done, bots on at 15 seconds a pick, so only your turns take the full timer.",
    plan: {
      leagueName: "[Seed] Draft mid-way",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 2,
      expireTurns: false,
      devBots: true,
      settleAfterSeed: false,
      devBotSeconds: 15,
    },
  },
  draft_expired: {
    label: "Draft: deadlines passed",
    description:
      "Drafting. Every group's turn is past its deadline, so the backstop (or the next request) auto-picks once per group within about 2 seconds.",
    plan: {
      leagueName: "[Seed] Draft deadlines passed",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 0,
      expireTurns: true,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  draft_last_round: {
    label: "Draft: last round",
    description:
      "Drafting. 24 of 25 rounds done in every group, bots off. Turn bots on or expire turns to reach the end.",
    plan: {
      leagueName: "[Seed] Draft last round",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 24,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  draft_your_turn: {
    label: "Draft: your turn",
    description:
      "Drafting. 15 players in 3 groups with queues, bots fast-forwarded to your turn, then 15 seconds a pick. Groups with no real player finish during seeding.",
    plan: {
      leagueName: "[Seed] Draft your turn",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 0,
      expireTurns: false,
      devBots: true,
      settleAfterSeed: true,
      devBotSeconds: 15,
    },
  },
  draft_screen: {
    label: "Draft: big screen",
    description:
      "Drafting. 15 players in 3 groups, bots on at 15 seconds a pick, so the groups without you play out live. Open the big screen to watch.",
    plan: {
      leagueName: "[Seed] Draft big screen",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 0,
      expireTurns: false,
      devBots: true,
      settleAfterSeed: false,
      devBotSeconds: 15,
    },
  },
  draft_complete: {
    label: "Draft: complete, with boards",
    description:
      "In progress. 15 players in 3 groups, all 25 rounds auto-picked, so every player has a board. Open the Board tab.",
    plan: {
      leagueName: "[Seed] Draft complete",
      viewerRole: "admin",
      fakeMembers: 14,
      fakeAdmin: false,
      draftAtOffsetDays: 0,
      poolSubmissions: 125,
      viewerQueueSize: 8,
      fakeQueueSize: 10,
      eventCount: 0,
      groupCount: 3,
      pickSeconds: 60,
      startDraft: true,
      advanceRounds: 25,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
  member_view: {
    label: "Regular member view",
    description:
      "Pre-draft. A fake admin runs it and you are a regular member.",
    plan: {
      leagueName: "[Seed] Member view",
      viewerRole: "member",
      fakeMembers: 11,
      fakeAdmin: true,
      draftAtOffsetDays: 7,
      poolSubmissions: 0,
      viewerQueueSize: 0,
      fakeQueueSize: 0,
      eventCount: 0,
      groupCount: 1,
      pickSeconds: 60,
      startDraft: false,
      advanceRounds: 0,
      expireTurns: false,
      devBots: false,
      settleAfterSeed: false,
      devBotSeconds: 0,
    },
  },
};

/** The plan for a scenario name, or `null` if there is no such scenario. */
export function planFor(name: unknown): ScenarioPlan | null {
  if (typeof name !== "string" || !Object.hasOwn(SCENARIOS, name)) {
    return null;
  }
  return SCENARIOS[name].plan;
}

/** Players in the finished league: you plus the seed players. */
export function totalMembers(plan: ScenarioPlan): number {
  return plan.fakeMembers + 1;
}

const SEED_SUBMITTERS = ["Sam", "Riley", "Jordan", "Casey", "Alex"];
const SEED_CATEGORIES = ["Sports", "Movies", "Politics", "Tech", "Weather"];

export interface SeedSubmission {
  readonly text: string;
  readonly submitter: string;
  readonly category: string;
}

/** Longest square text the pool accepts (`lib/pool/fields.ts`). */
const TEXT_MAX = 200;

/** Used only when no demo squares are given (tests, or a missing file). */
const FALLBACK: readonly SeedSubmission[] = SEED_SUBMITTERS.map(
  (submitter, i) => ({
    text: `Seed square ${i + 1}`,
    submitter,
    category: SEED_CATEGORIES[i % SEED_CATEGORIES.length],
  }),
);

/**
 * Deterministic pool rows for a scenario, drawn from `demo` (the demo squares) in
 * order. When the pool is bigger than the list, it starts over with " (2)", " (3)"
 * and so on, so every square still reads as distinct. Every 20th row repeats the
 * previous row exactly, so duplicates exist to test with. Every 11th submitter and
 * 13th category is blank, to exercise the fallbacks.
 */
export function seedPoolRows(
  count: number,
  demo: readonly SeedSubmission[] = FALLBACK,
): SeedSubmission[] {
  const base = demo.length > 0 ? demo : FALLBACK;
  const rows: SeedSubmission[] = [];
  let unique = -1;
  for (let i = 1; i <= count; i += 1) {
    if (i % 20 !== 0 || unique < 0) unique += 1;
    const source = base[unique % base.length];
    const pass = Math.floor(unique / base.length) + 1;
    const suffix = pass > 1 ? ` (${pass})` : "";
    const text =
      Array.from(source.text)
        .slice(0, TEXT_MAX - suffix.length)
        .join("") + suffix;
    rows.push({
      text,
      submitter: i % 11 === 0 ? "" : source.submitter,
      category: i % 13 === 0 ? "" : source.category,
    });
  }
  return rows;
}

/** Greatest common divisor, for choosing a stride that visits every index once. */
function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Which pool positions (0-based) go in a seeded queue, in queue order. Steps through
 * the pool with a stride that shares no factor with its size, so every pick is
 * distinct and the order looks scrambled, but the same `salt` always gives the same
 * result. `size` is capped at the pool size.
 */
export function seedQueueOrder(
  poolSize: number,
  size: number,
  salt: number,
): number[] {
  if (poolSize <= 0 || size <= 0) return [];
  const count = Math.min(size, poolSize);
  let stride = (Math.abs(salt) * 7 + 3) % poolSize || 1;
  while (gcd(stride, poolSize) !== 1) {
    stride = (stride % poolSize) + 1;
  }
  const start = Math.abs(salt) % poolSize;
  return Array.from(
    { length: count },
    (_, i) => (start + i * stride) % poolSize,
  );
}
/** Minutes between consecutive seeded events. */
export const SEED_EVENT_GAP_MINUTES = 20;

/**
 * Deterministic sample events for a scenario, oldest first. `names` are display
 * names to use (at least one). The mix covers every event type. The sequence is
 * sample noise: it does not describe how the league's data was really built.
 */
export function seedEventDrafts(
  count: number,
  names: readonly string[],
): EventDraft[] {
  const pick = (i: number) => names[i % Math.max(names.length, 1)] ?? "Someone";
  const drafts: EventDraft[] = [];
  for (let i = 0; i < count; i += 1) {
    switch (i % 8) {
      case 0:
        drafts.push(memberJoined(pick(i)));
        break;
      case 1:
        drafts.push(poolChanged("imported", 10 + (i % 5)));
        break;
      case 2:
        drafts.push(memberJoined(pick(i + 1)));
        break;
      case 3:
        drafts.push(poolChanged("added", 1));
        break;
      case 4:
        drafts.push(
          draftDateChanged(i % 16 === 4 ? null : "2026-03-01T19:00:00.000Z"),
        );
        break;
      case 5:
        drafts.push(poolChanged(i % 16 === 5 ? "edited" : "deleted", 1));
        break;
      case 6:
        drafts.push(joinCodeRegenerated());
        break;
      default:
        drafts.push(
          i % 16 === 7
            ? memberLeft(pick(i))
            : adminTransferred(pick(i), pick(i + 1)),
        );
    }
  }
  return drafts;
}
