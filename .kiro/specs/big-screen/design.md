# F9: Live Feed And Big Screen. Design
## Data Model
Migration `0012_dev_bot_delay.sql`:
- `leagues.dev_bot_seconds int not null default 0 check (dev_bot_seconds in (0, 3,
  10))`, plus `check (dev_bot_seconds = 0 or seed_scenario is not null)`.
- A new internal function, `draft_turn_deadline(p_group uuid, p_basis timestamptz)
  returns timestamptz`, returns the deadline for whoever is now on the clock:
  - `p_basis + dev_bot_seconds` when bots are on, the delay is above 0, and the user
    on the clock is a seed user;
  - otherwise `p_basis + pick_seconds`.
- `draft_record_pick` is replaced (same signature) so it uses
  `draft_turn_deadline`. The clock is advanced first, then the deadline is set from
  the new `next_pick`'s user.
- `create_draft_clocks` is not changed. The first turn uses the pick timer, which is
  fine.
- `settle_league` is replaced so the "bots pick at once" condition applies only when
  `dev_bot_seconds = 0`. With a delay, a bot turn is due when its short deadline
  passes, like any other turn.
- `settle_due_drafts` is unchanged: it already includes `dev_bots` leagues and those
  with a passed deadline.
- Execute is revoked as before. The migration carries the full new function bodies
  (it never edits 0011).

## Pure Logic
- `lib/draft/engine.ts`: `nextDeadline` gains an optional `botSeconds`, and the model
  `settle` uses it (bot turns are due at their short deadline when `botSeconds > 0`).
  The property tests are extended.
- `lib/screen/` (new, framework-free):
  - `feed.ts`: `draftFeed(state, events, filter)` turns room state plus event payloads
    into feed items `{ seq, group, kind, text, at }`, newest first, filtered by group.
    It reuses `describeEvent`.
  - `moments.ts`: a `MomentQueue` holds the cards waiting to show. `push(picks)`,
    `next(now)` and `skipBeyond(3)` are driven by a clock passed in, so tests need no
    timers. A card shows for `MOMENT_MS = 5000`.
  - `view.ts`: `parseScreenGroup(raw, groups)` returns a group number or `"all"`, and
    always returns the single group for a one-group league.

## Server
- `lib/dev/reset.ts` (or `engine.server.ts`): `setDevBotSeconds(tx, leagueId, s)`.
- `POST /api/dev/draft` accepts the action `bot_delay` with `seconds` (0, 3 or 15; changed from 10 after testing).
- No new public route. The screen uses `readRoomSnapshot` and `/draft/state`.

## Layout And Routes
- The screen lives in a new route group, `app/(screen)/leagues/[leagueId]/screen/`,
  with its own layout: `ServerClockProvider` and `data-theme="dark"`, and no
  `AppHeader` or `SubNav`. The URL is `/leagues/[id]/screen`, as in the URL scheme.
  The `(app)` leagues layout does not cover it.
- `page.tsx` (server):
  1. Check the session; send signed-out visitors to `/sign-in?next=...`, as the proxy
     already does.
  2. Run `getLeague`, then `readRoomSnapshot`. Either missing gives not found.
  3. Show the not-started state, or render `<BigScreen>`.

## Components
- `components/screen/BigScreen.tsx` (client):
  - It uses `useRoom` for state and connection. The group view is held in the URL
    (`?group=`), changed by the selector with `router.replace`.
  - It renders `ScreenHeader`, then `AllGroups` or `OneGroup` or `ScreenComplete`,
    then `PickMoment`.
- `ScreenHeader`: the league name, the view, the connection badge, the group
  selector, Fullscreen (`document.documentElement.requestFullscreen`, hidden when
  `document.fullscreenEnabled` is false), and the sound toggle (shared `sound.ts`).
- `GroupColumn` (shared by `AllGroups`): number, round and pick, on the clock,
  `useCountdown` (nudge as in the room), and the last 5 picks.
- `OneGroup`: the large layout from the wireframe.
- `PickMoment`: it watches `useRoom`'s state for new picks. It diffs pick numbers per
  group against the previous render, and ignores the first render. It feeds
  `MomentQueue`, shows the current card with an enter class (no animation under
  reduced motion), and plays the chime if sound is on.
- `ScreenComplete`: `GroupGrid` for one group, with Previous and Next.
- `useWakeLock()`: requests `navigator.wakeLock` while visible, re-requests on
  `visibilitychange`, releases on unmount, and ignores errors.
- `components/draftRoom/RoomFeed.tsx`: the Feed tab. It holds draft events from the
  room's `useLeagueEvents` (current session) plus "Show more", which reads older
  `league_events` through the browser Supabase client (RLS, `seq < oldest`, draft
  types, 100 at a time). It has a group filter. Shared with `AllGroups` (latest 12,
  no "Show more").
  - To get the event list, `useRoom` also exposes `events` (the feed's events).
- The draft room's tabs become Pool, Queue, Picks and Feed. On wide screens, Feed sits
  under Picks in the side column. "Big screen" links (new tab) go in the room's top
  row and on the overview's draft panel.
- `components/dev/DevDraftPanel.tsx`: a bot delay select (0, 3, 15).
- Styles use tokens only. Large sizes use `--text-3xl` and `--text-4xl`. New tokens
  only if needed (a moment card size, added to `tokens.css`).

## Dev Scenario
`draft_screen`: as `draft_started` (15 in 3, queues), with `devBots: true` and a new
plan field `devBotSeconds: 3`. Seeding writes `dev_bot_seconds`, then (with
`settleAfterSeed`) settles. The viewer is in some group, so that group waits for them,
and the other two play out at a pick every 3 to 5 seconds (the 5-second cron backstop
or a screen nudge).

## Testing Plan
- **Property tests:**
  - The model `settle` with `botSeconds`: no bot pick happens before its short
    deadline, real players keep the pick timer, and everything else from F7 still
    holds.
  - `MomentQueue`: every pushed pick is either shown or skipped (when there are more
    than 3), in order, and nothing is shown twice.
  - `draftFeed`: newest first, the filter is exact, and each event appears once.
- **Example tests:** `parseScreenGroup`, and the feed text for each kind.
- **Route tests:** the dev draft `bot_delay` (validation, seed only).
- **Component tests:**
  - The screen: All groups, one group (from the URL), a one-group league, the
    complete state with Previous and Next, and the not-started state.
  - Fullscreen is hidden when it isn't supported.
  - The wake lock is requested, and re-requested when the tab becomes visible.
  - Moment cards appear for new picks and not for the first snapshot.
  - The reduced-motion class rule in the stylesheet.
  - The room's Feed tab, its filter and "Show more".
- **Integration** (`draftEngine` additions):
  - With bots and a 3-second delay, a seed player's deadline is 3 seconds after their
    turn starts and a real player's uses the pick timer.
  - Settle does not pick a bot before its deadline.
  - The constraints refuse a delay outside seed leagues and values other than 0, 3
    and 10.
- **Manual (the user):**
  - `draft_screen` on the laptop at full screen; watch two groups play out; check the
    cards and the chime.
  - Switch to one group.
  - Check on the TV if one is available.
  - Reduced motion.
  - Finish a draft and page through the grids.
  - The room's Feed tab on a phone.

## Steering Updates
- `structure.md`: the `(screen)` route group, `lib/screen/`, `components/screen/`,
  migration 0012, and the top-level layout block (no new top-level directory).
- `draft-rules.md`: no rule changes.
- `roadmap.md`: the status, the F10 handoff, and the dev bot delay.
- `conventions.md`: the dev bot delay is dev-only (seed leagues).
