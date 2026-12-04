# F9: Live Feed And Big Screen. Requirements
Depends on F8 (and through it F7). Rules referenced: `draft-rules.md` (The Draft: "a
full-screen group-wide feed is available for a shared display"), `conventions.md`,
`.kiro/specs/design-system/` (big screen wireframe and rules).

## Decisions Recorded
- **The big screen** is at `/leagues/[leagueId]/screen`. It has no app header or
  navigation, is always dark, and fills the window (`100dvh`), with text sized to read
  across a room. It is opened from a "Big screen" link in the draft room and on the
  overview, and it goes live like the room does: one snapshot, then events applied in
  the browser.
- **All groups by default**:
  - Each group gets a column with who is on the clock, a countdown and the last few
    picks, and a combined feed runs below the columns.
  - `?group=N` (a selector on the screen) shows one group full size: on the clock,
    round and pick, a large countdown and the latest picks.
  - A league with one group always uses the full-size view.
- **The pick moment**: each new pick shows as a large card ("Ada picked 'Team X
  wins'") for about 5 seconds, then joins the feed. Picks that arrive close together
  queue, so none is missed. Reduced motion shows the card without animation.
- **The fuller feed** is a Feed tab in the draft room (next to Pool, Queue and Picks):
  every draft event across all groups, newest first, filterable by group. The screen
  uses the same component. The overview's Activity list is unchanged.
- **Members only**: the TV signs in as any member (Google or Dev sign-in). A link that
  works without signing in would need a new kind of access token; it is out of scope.
- **Keeping the TV awake**: a Fullscreen button, and a screen wake lock where the
  browser supports it. The wake lock needs a secure context (`https`), so over the
  LAN address the TV's own sleep setting applies.
- **Sound**: an optional chime on each pick, off by default. It uses the same
  "sound" choice as the draft room (one toggle per device).
- **After the draft**: "The draft is complete" with every group's final grid, one
  group at a time with Previous and Next, until boards arrive (F10, F11).
- **Watchable bots (dev only)**:
  - A per-league bot delay, `dev_bot_seconds` (0, 3 or 15; changed from 10 after testing), set from the dev draft
    panel.
  - With bots on and a delay above 0, a seed player's turn gets a deadline of that
    many seconds instead of the pick timer, so the clock, countdown and nudges work as
    normal.
  - 0 keeps F7's behavior (bots pick at once).
  - This changes an F7 engine function, through a new migration.

- **No scrolling** (added after F11 testing): the screen is exactly one window tall,
  with rows for the header, the main area and a bottom strip. Sizes come from the
  `--screen-*` tokens (the window height), so a bigger screen shows bigger text. What
  does not fit is cut: lists drop their oldest lines and long text ends in an
  ellipsis. The pick card lives in the bottom strip, never over the page; with no card
  up, the strip shows the latest pick quietly. Boards are a square sized to the
  remaining height. Final grids show one line per pick.
- **Size follows importance** (after F11 testing): named tokens (`--screen-meta`,
  `-body`, `-title`, `-card`, `-name`, `-clock`, `-hero`). The player on the clock and
  the countdown are the largest; in the one-group view they use `--screen-hero`.
  History, labels and the feed are the smallest.
- **Board squares fit first**: the board takes all the height under one controls row
  (the Boards/Grids toggle sits in the header), squares are as large as possible, and
  each square's text is sized from the square itself (`squareFont` in
  `lib/boards/fit.ts`, in `cqmin`), so it always fits and grows with the screen.
  Fitting matters more than being readable at a glance; round labels are not shown
  on the big screen.

## User Stories And Acceptance Criteria
### R1. The screen
1. `/leagues/[leagueId]/screen` is for members only (otherwise not found). It shows no
   app header and no league navigation, is dark, and fills the window.
2. Before the start it says the draft has not started.
3. A top line shows the league name, the view ("All groups" or "Group N"), a
   connection badge, and controls: the group selector, Fullscreen and Sound.
4. Controls are reachable by keyboard and at least 44px.
5. The draft room and the overview (while drafting or complete) link to it, opening in
   a new tab.
### R2. All groups
1. Each group's column shows the group number, round and pick, the player on the
   clock, a countdown in server time, and the last 5 picks.
2. A finished group's column says it has finished.
3. Below the columns, the combined feed shows the latest 12 draft events.
4. Columns fit side by side up to 4 groups. With more, they wrap into rows.
### R3. One group
1. `?group=N` shows group N full size: "On the clock" and the player's name in the
   largest type, round and pick, the countdown, and the latest 10 picks with player,
   round and pick, and square.
2. An unknown or missing `N` falls back to All groups. A one-group league always shows
   this view.
3. The countdown nudges settle at zero, as in the room.
### R4. The pick moment
1. When a `pick_made` event arrives (after the first load), a large card shows the
   player, the square and the group for about 5 seconds.
2. Several picks queue and show one after another. If more than 3 are waiting, the
   rest are skipped to keep up; they still appear in the feed.
3. With reduced motion, the card appears and disappears without animation.
4. Picks already in the first snapshot never produce a card.
### R5. The fuller feed
1. The draft room has a Feed tab (on phones) or panel (wide) listing draft events
   (`pick_made`, `group_finished`, `draft_completed`, `draft_started`) across all
   groups, newest first, each with a time.
2. A group filter shows All or one group.
3. It shows the latest 100, with "Show more" loading older events through the RLS
   catch-up read.
4. It updates live.
### R6. Awake and sound
1. Fullscreen enters and leaves full-screen mode, where the browser supports it. The
   button is hidden where it does not.
2. While the screen is open and visible, it holds a screen wake lock if the browser
   allows one, and takes it again when the tab becomes visible. It fails silently
   otherwise.
3. With sound on, each pick card plays a short chime.
### R7. Complete
1. When the draft is complete, the screen shows "The draft is complete" and one
   group's full grid at a time, with Previous and Next.
### R8. Watchable bots (dev)
1. The dev draft panel offers bot delay 0, 3 or 15 seconds. It is stored on the league
   and allowed only for seed leagues.
2. With bots on and a delay `d > 0`, whenever a seed player comes on the clock their
   deadline is `d` seconds after their turn started. A real player's deadline uses
   the pick timer. With `d = 0`, seed players pick at once (unchanged).
3. Scenario `draft_screen`: 15 players in 3 groups, bots on, a 3-second delay, and
   the viewer in group 1.

## Out Of Scope
- Boards (F10, F11).
- A sign-in-free or token link for the screen.
- Casting or controlling the screen from a phone.
