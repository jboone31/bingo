---
inclusion: auto
name: roadmap
description: The ordered feature list (F0 to F11) with scope, dependencies, status and open questions for each feature. Use when starting, planning or speccing a feature, or when checking what is built or what comes next.
---

# Roadmap

Features in dependency order. Each one becomes its own spec (requirements, design,
tasks) under `.kiro/specs/`. This list says what each feature covers and what it
needs. It does not say how to build it.

Behavior rules live in `draft-rules.md`. Update the status column as specs are
written and features ship.

## Starting A Feature

1. Read the feature's section below and the features it depends on.
2. Resolve that feature's **Open** questions with the user before writing
   requirements. Record each answer in the spec, and in `draft-rules.md` or
   `product.md` if it changes a rule.
3. Follow `conventions.md` for access, database, routes and testing. For timers,
   realtime or the event log, also read `reference-bbb.md`.
4. List the dev scenarios the feature needs (see `conventions.md`, Dev Scenarios)
   and include building them in the tasks.
5. Create the spec at `.kiro/specs/<feature-name>/`.
6. When the feature ships, set its status here and update `structure.md` if the
   layout changed.

| #   | Feature                         | Depends on     | Status      |
| --- | ------------------------------- | -------------- | ----------- |
| F0  | Foundation (scaffold, steering) | none           | Done        |
| F1  | Auth and profiles               | F0             | Done        |
| F1.5 | Design system and app shell    | F1             | Done        |
| F2  | Leagues                         | F1.5           | Done        |
| F2.5 | Dev tooling and seed scenarios | F2             | Done        |
| F3  | Pool administration             | F2             | Done        |
| F4  | Pre-draft pool and queue        | F2, F3         | Done        |
| F5  | Realtime and event log          | F2             | Done        |
| F6  | Draft setup and start           | F3, F4         | Done        |
| F7  | Draft engine and timers         | F5, F6         | Done        |
| F8  | Draft room UI                   | F7             | Done        |
| F9  | Live feed and big screen        | F7             | Done        |
| F10 | Board generation                | F7             | Done        |
| F11 | Board view and export           | F10            | Done        |

## Status And Handoff

Built and committed: **F0 to F11**: the whole roadmap. Nothing is half done. The
working tree is clean.

**Next:** nothing is planned. Candidates the user has mentioned or that are out of
scope so far: marking squares as they happen during the year (`product.md`), admin
transfer polish, a sign-in-free big screen link, and the open threads below.

Unconfirmed manual checks: F6 (`draft-setup` 6.3 to 6.6), F7 (`draft-engine` 6.3 to
6.7), F8 (`draft-room` 7.3 to 7.8), F9 (`big-screen` 6.3 to 6.7; the user reported
the big screen working after the timing fix), F10 (`boards` 5.3 to 5.5) and F11
(`board-export` 4.3 to 4.7).

F5 manual checks (`realtime-events` 6.3 to 6.6: Activity list, two-tab live updates,
offline catch-up, 360px) have not been confirmed by the user.

**Manual checks still unticked** in the specs (the user tested most flows informally
but has not confirmed these):
- `design-system` 7.1: gallery in light and dark, keyboard only, reduced motion. 7.2:
  sign-in, profile edit and sign out end to end (almost certainly fine, since the user
  signs in daily, but never explicitly confirmed).
- `dev-tooling` 6.2: `/dev` returns 404 with the flag unset.
- `leagues` 6.2, `pool` 6.2, `queue` 7.5: layouts at 360px and desktop width.
- `queue` 7.1 to 7.4: filters, queue buttons, drag on laptop and phone, two-tab check.
  Drag worked on desktop. On the phone it was reworked (press-and-hold touch drag, one
  finger only, edge scrolling) and a hydration error was fixed; neither fix has been
  re-confirmed on the phone.

**Open threads, none blocking:**
- Supabase rejects the LAN address as a sign-in redirect even with exact allowlist
  entries. Unexplained. The phone uses "Dev sign-in" instead.
- One 500 on `PATCH /api/leagues/[leagueId]` (draft date) happened once and did not
  recur. Unexpected route errors are now logged on the server.
- `devTools.integration.test.ts` has not been run by an agent (needs the service-role
  key; see `workflow.md`).
- League names show in capitals because headings are styled that way. The user was
  asked whether to show them as typed; no answer yet.
- Optional, not built: "Move to top" or "move to position" for long queues.
- Decided to skip for now: attempt limits on join codes.
- Still open product questions: none from the original list (F8, F11 and PNG settled).

**Building blocks to reuse, not rebuild:** `lib/api` (`handle`, `handlePublic`,
`readJsonObject`, `parseUuid`, `ok`/`fail`); `lib/leagues/guard.ts` (`assertAllowed`,
`lockLeagueForMember`); `lib/queue/queries.ts` (`lockMemberForQueue`); `lib/ids`
(`newRequestId`); `lib/format` and `LocalTime`; `lib/pool/csv.ts` (`serializeCsv`);
`components/leagues/ConfirmAction`, `components/ui/*` (including `Pagination` with
`params`), `components/pool/*`, `components/queue/*`; `test/helpers/leagueRoutes.ts`
(route test mocks); `test/integration/helpers` (users, leagues, `asRole`, cleanup);
`lib/dev/scenarios.ts` (add each feature's seed scenarios here).

## F0: Foundation (done)

Next.js app on Node 26, Supabase connection and migration runner, env validation,
health route, test tooling, and these steering files.

## F1: Auth and profiles

- Sign in with Google through Supabase Auth.
- A profile per user with an optional display name, editable later.
- Session handling across server and browser, and protected routes.
- Sign out.

Decided: the profile stores the Google full name at first sign-in (else
`Player xxxx`). See `.kiro/specs/auth-and-profiles/`.

## F1.5: Design system and app shell

- Design tokens (color, type, spacing) and a CSS approach, chosen once.
- Shared components in `components/`: buttons, inputs, cards, dialogs, toasts,
  empty, loading and error states.
- App shell with navigation, signed-in header, and a URL scheme for league pages.
- Mobile-first layout rules, plus the rules for the big-screen view.
- Rough wireframes (markdown or ASCII) for home, league, pre-draft, draft room, big
  screen and board. Per-feature layout detail stays in each feature's spec.
- Shared date and time formatting: times are stored as `timestamptz` and shown in
  each viewer's own time zone.
- Restyle the F1 screens (sign-in, profile, home) with the new components.

Decided: CSS Modules with CSS variables, sports-draft broadcast look, follows the
system light/dark setting. See `.kiro/specs/design-system/`.

## F2: Leagues

- Home screen listing the player's active leagues, with actions to join or create.
- Create a league. The creator becomes admin.
- Invite by link or join code. Joining adds the player as a regular member.
- A league view that shows the pre-draft flow until the draft starts.
- Block joining once the draft has started.
- League status, one field used by every later feature: `pre_draft`, `drafting`,
  `in_progress`. Enforced in the database. Changes only move forward.
- Players can leave a league during `pre_draft`. The admin cannot leave without first
  transferring admin or deleting the league.
- Admin transfer to another member, if it stays small (one transaction, one route).
  Not required for the MVP.
- First task: extract `lib/api/` (JSON body parsing, the `{ ok, reason }` response
  shape, an auth wrapper) from the F1 routes, and use it for every new route.

Decided: the admin also plays, so they count in `N`. See `draft-rules.md`.

Decided: the admin can delete a league by typing its name. (Originally `pre_draft`
only; changed after F6 to any status, so a practice draft can be thrown away.)
The admin can remove members pre-draft. Join codes are 8 characters with no attempt
limit for now. See `.kiro/specs/leagues/`.

## F2.5: Dev tooling and seed scenarios

- A `/dev` page that builds a league in a chosen state: empty, with players, full,
  or viewed as a regular member. Scenarios are data in `lib/dev/scenarios.ts`, and
  each feature adds the states it introduces.
- Fake users and a dev-only "act as" switcher, so one person can test several roles
  without Google accounts.
- Reset one scenario league without touching real data.
- Safety: dev routes and seeds run only with an explicit env flag, never in
  production, and touch only rows tagged as seed data.
- Shared integration-test helpers already exist in `test/integration/helpers/`
  (created in F2); extend them into the seed tooling.
- F2 scenarios to build: `league_empty` (admin only), `league_with_players` (admin
  plus 11 members and a draft date), `league_full` (100 members), `member_view` (the
  viewer is a regular member).

Decided: one Supabase project, no separate dev database. The safety rules above
are therefore mandatory, and seeded users and leagues are tagged so they can be
removed cleanly.

## F3: Pool administration

- Draft date: set at creation and editable by the admin in league settings before
  the start. Built in F2; nothing more to do here.
- CSV upload (submission text, submitter, category), with clear errors for bad rows.
- Add a single submission.
- Edit, remove, and recategorize submissions during pre-draft.
- Creating a league with no CSV gives an empty pool.

Decided: submitter names are always visible to players, so no column hiding is
needed in the pool read path.

Decided (after F11): a square can have several submitters, separated by `;` in the
same field, with a Submitter filter (`by`) in the pool and the draft room. See
`.kiro/specs/submitters/`.

Decided: every submission has a unique row id. A re-upload appends, but a CSV skips
rows whose text is already in the pool or repeated in the file (changed after F11;
adding by hand still allows duplicates, see `.kiro/specs/csv-duplicates/`). Uploads are all or nothing and safe to repeat. The admin can edit and delete
single rows, or clear the pool. See `.kiro/specs/pool/`.

## F4: Pre-draft pool and queue

- Navigation between pre-draft views (pool, queue, league info).
- Browse the pool with filter and sort by category.
- Add a submission to the personal queue from the pool.
- Drag to re-rank the queue, usable on touch screens.
- Show the draft date to everyone.
- The pool browser (filter and sort) and the draggable queue are shared components in
  `components/`, built here and reused by the draft room in F8.

Decided: category filter ignores capitalization, plus text search and sort; queues
hold individual rows (200 max), are private to their owner, and are cleaned up when a
square, member or league is deleted; re-ordering by drag handle and by buttons; editable
while `pre_draft` (F7 extends it). See `.kiro/specs/queue/`.

## F5: Realtime and event log

- An append-only, ordered event log for league and draft activity.
- Subscribing clients fold events into one view, with reconnect and catch-up.
- Access rules so members see their league's events. The event log ships with
  league-level events only. F7 adds group-scoped events and their access rules once
  draft groups exist (F6).
- A shared way for clients to know server time.

Decided: group scoping is deferred to F7. F5 does not depend on F6.

Decided: one table, `league_events`, with a gap-free per-league `seq` assigned under the
league row lock; events appended in the change's transaction, only when something
changed; names copied into payloads; event types are open (a format check); all events
kept. Server time from `GET /api/time` and `useServerNow()`. First consumer: the
overview's Activity list (latest 50), which refreshes the page on new events. See
`.kiro/specs/realtime-events/`.

Open: how groups map onto channels and access rules (answered in F7).

From earlier features:
- Nothing subscribes to Realtime yet, and no table is in the publication. Add each
  subscribed table to the publication in its own migration (`conventions.md`).
- Mutation points that could emit league events today: `app/api/leagues/**` (join,
  leave, remove, transfer, join-code, draft date, delete) and the submissions routes.
- Server time: `reference-bbb.md` has the offset pattern. Existing time display is
  display only (`LocalTime`).

## F6: Draft setup and start

- Admin sets the group count, changeable during pre-draft.
- Admin sets the per-pick timer (default 60 seconds).
- The minimum pool size, `ceil(N / G) x 25`, is shown live and blocks the start.
- Start with an explicit confirmation.
- On start: set the league status to `drafting` (which locks joining), split members
  into balanced random groups, and set random snake order per group. The pool is not
  copied: each group drafts from the league's submissions, and availability is the
  absence of a pick in that group.
- A league with fewer members than groups cannot start.

Decided: 1 to 10 groups (default 1); pick timer 10 to 900 seconds (default 60); a
Draft setup panel on the settings page; a confirm dialog with a summary, no typed name;
the draft date does not gate the start; the start carries the confirmed player and
group counts and is refused if they changed; a repeated start succeeds as "already
started". See `.kiro/specs/draft-setup/`.

From earlier features:
- The start must lock the league row `for update`. Pool writes lock it the same way,
  and queue writes hold it `for share`, so the start cannot interleave with either.
  Joining is already blocked by `league_members_guard`.
- Setting `drafting` already freezes the pool (`submissions_guard`), membership
  (`league_members_guard`, and the leave and remove rules) and queues
  (`queue_items_guard`) in the database. F7 must loosen the queue guard.
- Group count and pick timer need new columns (a new migration). `N` includes the admin.
- Dev scenarios: add "pool ready to start" variants as needed (`pool_ready` exists).

## F7: Draft engine and timers

- Turn order per group, a deadline per turn, and picks that respect availability.
  A pick is unique on `(group_id, submission_id)`, so the database refuses a second
  pick of the same square in one group.
- Group-scoped events and their access rules, and the answer to how groups map onto
  Realtime channels.
- One idempotent settle operation for expired turns, including cascades across
  several expired turns.
- Auto-pick from the queue, else random.
- Triggers: client nudges, every pick or queue write, and a seconds-level `pg_cron`
  backstop.
- Draft completion per group, and detection that all groups are done. The last pick
  of the last group calls board generation (F10) in the same transaction.
- Dev controls (dev flag only): shorten the pick timer, expire the current deadline
  on demand, and let bots pick for chosen players, so the draft room can be tested
  without waiting.

Decided: the engine is SQL (one implementation for routes and the 2-second `pg_cron`
backstop) with a pure TypeScript model for tests; per-group clocks; manual picks
restart the timer, auto-picks keep the schedule so missed turns cascade; picks carry a
pick number; drafted squares leave the group's queues and pool view only; draft events
share `league_events` (one channel per league); memberships fixed after the start;
dev bots and expire-now. See `.kiro/specs/draft-engine/`.

From earlier features:
- F6 built the start (`lib/draft/start.ts`). After it: `leagues.status = drafting`,
  `draft_started_at` (database time), `pick_seconds`, `group_count`; `draft_groups`
  (number 1 to G) and `draft_group_members` (group, user, `position` 1 to size, the
  round-1 order). No turns or deadlines exist yet: derive turn 1 from
  `draft_started_at`. Leagues started before F7 ships (seed and test only) have no
  clock; decide whether F7 backfills them or they are reset.
- Group rows cannot be edited (trigger). A member row disappears only if the user
  account is deleted (cascade through `league_members`); the engine must tolerate a
  missing player mid-draft or block account deletion.
- `draft_started` seed scenario: 15 players in 3 groups with queues, started.
- F5 built the event log (`lib/events/`, `league_events`). Draft events can use the
  same table and `appendLeagueEvent`, or a group-scoped table with its own policy; both
  keep the per-scope gap-free `seq`. In F5 the client does **not** derive state from
  events (it refreshes server data). If the draft room derives state from events, the
  50-event first load is not enough: load a snapshot plus the `seq` it reflects, then
  apply later events, or load the whole group log (bounded at 25 x group size). Decide
  in the F7 spec, and revisit retention.
- Countdowns: use `useServerNow()` from `components/realtime/ServerClockProvider.tsx`.
  Nudge responses can also carry `now` to refine the offset.
- Queues must stay editable during the draft. Replace `queue_items_guard` in a new
  migration so `drafting` is allowed, and update `canEditQueue` and `canAddToQueue` in
  `lib/queue/rules.ts` and the tests that expect 409 `league_not_pre_draft`.
- The pool stays frozen. Picks reference `submissions.id`; never assume text is unique.
- Server code connects as the database owner, so settle and auto-pick can read every
  player's queue despite the owner-only policy (integration tests rely on this).
- Decide whether a picked square leaves each player's queue in the same group.
- `pg_cron` is already enabled (migration 0001). Routes that trigger settle should use
  `handle`, carry request ids where a repeat could matter, and lock the league row.
- Add draft-state seed scenarios (mid-draft, expired deadline) and the dev controls.

## F8: Draft room UI

- Remaining submissions with filter and sort, and an add-to-queue action.
- Queue shown as a sidebar, or a bottom sheet on mobile, editable during the draft.
- My picks so far, and confirmed picks of other players. Own group is shown apart from
  other groups.
- Search the pool to find where a square ended up.
- Turn indicator and countdown. The round-to-square mapping is not shown.
- A live banner with the latest event.

Answered in F8: the banner is group-wide, with a ticker for the other groups.

Decided: one room per player at `/leagues/[id]/draft`; a banner for your group (clock,
who is on it, latest pick) with a ticker for other groups, not pinned; on your turn a
bar pinned to the top of the window flashes (solid under reduced motion), the title
counts down, the phone vibrates and a tone can play; Draft
on every pool and queue row after a confirmation; tabs on phones; a consistent
snapshot route plus events applied in the browser; the pool filtered in the browser.
See `.kiro/specs/draft-room/`.

From earlier features:
- F7 built the engine. Pick with `POST .../draft/pick { submissionId, pickNumber }`
  (refusals: `not_your_turn`, `stale_pick`, `square_taken`, `draft_not_running`).
  State: `draft_clocks` (per group: `next_pick`, `deadline`) and `draft_picks`, both
  member-readable; `getDraftStatus` in `lib/draft/read.ts` is a starting point.
  `pick_made` events carry the whole pick and the next turn (user, deadline), so the
  room can apply them directly; on a gap, re-read clocks and picks.
- The pool page already reads `available_submissions` (squares not drafted in the
  viewer's group), and queues are editable while `drafting`.
- `Countdown` (`components/draft/`) renders server time and nudges settle once per
  deadline. Keep its pending-nudge-in-a-ref fix (a per-tick effect cleanup cancelled
  nudges with a pause longer than a tick).
- The overview's Draft status panel and `DevDraftPanel` exist; the room can reuse them.
- Reuse `PoolFilterBar` (takes a `basePath`), `SubmissionList`, `Pagination`,
  `QueueList` and `QueueToggle`. `QueueList` starts over when its `key` changes; the
  queue page keys it by the server's item ids.
- Force dark with `data-theme="dark"` (see `.kiro/specs/design-system/`).
- Drag on touch uses a press-and-hold (`components/queue/sensors.ts`).

## F9: Live feed and big screen

- A fuller feed of recent events across groups.
- A full-screen mode built for a shared display.


Decided: `/leagues/[id]/screen` (own route group, no shell, dark); All groups by
default with `?group=N` for one group; a 5-second card per new pick (queued, the
newest 3 kept); a Feed tab in the draft room shared with the screen; members only;
Fullscreen and a wake lock (https only); optional chime; final grids when complete; a
dev bot delay so a seeded draft can be watched. See `.kiro/specs/big-screen/`.

Changed after F9 testing (migration 0013): bots take 15 s a pick by default (delays
0, 3, 15; 0 to fast-forward), the backstop runs every 2 s, and every nudge re-reads
events at once (and retries if it arrived before the server's deadline), so screens
do not wait on Realtime. Realtime delivery itself is still unconfirmed in a browser.

Changed after F11 testing: the big screen never scrolls (one window tall, `--screen-*`
tokens from the window height, overflow cut); the pick card has its own bottom strip
so it cannot cover a timer; boards and final grids are sized to fit.

From earlier features:
- Reuse from F8: `readRoomSnapshot` and `GET .../draft/state` (every group's picks at
  one `lastSeq`), `useRoom` (snapshot plus live events), `applyEvents`, `describePick`,
  `GroupGrid`, and the event text in `lib/events/describe.ts`.
- The big screen route is `/leagues/[leagueId]/screen` (URL scheme), forced dark.
- `useLeagueEvents` takes a `fromSeq`, so a screen can start from a snapshot.
## F10: Board generation

- Runs in the same transaction as the final pick of the last group. It also moves
  the league from `drafting` to `in_progress`, so boards exist the moment the draft
  ends.
- Round-1 pick goes in the center. Other rounds map to positions at random, once
  per league, the same for every player.
- The mapping is generated at this point, not at draft start, and is hidden until
  then, so nobody can draft around it.
- Boards are stored so they do not change after generation.

Decided: the mapping is per league and stays hidden until boards are generated.


Decided: boards and the layout are made in the transaction of the last pick
(`generate_boards`, called from `draft_complete_if_done`), stored in `board_layouts`
and `board_squares`, written once; every member sees every board; a basic board page
(`/leagues/[id]/board`, Board tab) moved here from F11. See `.kiro/specs/boards/`.

From earlier features:
- F9's screen shows final grids when complete; once boards exist it could show them
  (an F11 decision). The engine's last function body is in migration 0012
  (`draft_record_pick`, `settle_league`); `draft_complete_if_done` is still 0011's.
- F7 calls `draft_complete_if_done` (SQL, migration 0011) in the transaction of the
  last pick. It sets `in_progress`, `draft_completed_at` and appends
  `draft_completed`. Add board generation there (a new migration replacing the
  function). Leagues completed before F10 (seed and test) need a backfill.
## F11: Board view and export

- A view of the player's generated card (basic page built in F10).
- Export the card as a PNG.
- Export the full draft results as CSV.

Decided: every member can download the CSV; it includes squares drafted in no group;
the PNG is drawn on the server (`next/og`); the big screen pages through boards after
the draft; the overview leads to the boards after the draft. See
`.kiro/specs/board-export/`.

From earlier features:
- F10 built the board page and `BoardCard` (a 5x5 table, positions 0 to 24, center
  12) and `getBoard` (`lib/boards/read.ts`). F11 adds PNG export, CSV export and
  styling. Decide whether the big screen shows boards when complete.
- The CSV can join `draft_picks`, `board_squares` and `submissions`; the server reads
  as the owner, so authorize in the route.
- `serializeCsv` (`lib/pool/csv.ts`) quotes cells but does not guard against
  spreadsheet formulas. Neutralize cells that start with `=`, `+`, `-` or `@` in the
  export.
