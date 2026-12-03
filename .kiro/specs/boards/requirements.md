# F10: Board Generation. Requirements
Depends on F7 (and shows in F8 and F9 surfaces). Rules referenced: `draft-rules.md`
(Boards), `conventions.md` (RLS Policies, Database, Dev Scenarios).

## Decisions Recorded
- **Boards are made in the transaction of the draft's last pick.** That pick, the move
  to `in_progress`, the mapping and every board commit together. If anything is wrong
  (a player without exactly 25 picks), the last pick fails rather than producing a
  broken board. The engine already guarantees 25 picks each.
- **Storage**:
  - `board_layouts` holds the league's mapping: round to position. Positions run 0 to
    24, left to right and top to bottom, and the center is 12.
  - `board_squares` holds one row per player per position, with the square and the
    round.
  - Both are written once and never edited, so boards do not change after
    generation.
- **Mapping**: round 1 is the center. Rounds 2 to 25 take the other 24 positions in a
  random order chosen at generation (Postgres `random()`), once per league, the same
  for every player in every group. Nothing exists before then, so the mapping cannot
  leak.
- **Visibility**: once generated, every member can read every board and the mapping
  (every pick is already visible to all members).
- **A simple board view in F10**: `/leagues/[leagueId]/board` shows your 5x5 card,
  with a selector for other players' boards, and the league nav gets a Board tab once
  the draft is complete. F11 keeps PNG export, CSV export and visual polish.
- **Backfill**: the migration generates boards for leagues already `in_progress`
  without them (seed and test only).
- **End of draft**: the draft room and the big screen say "Boards are ready" with a
  link to the board page. `draft_completed` reads "The draft is complete. Boards are
  ready." The big screen keeps its final grids for now (showing boards there is an
  F11 question).
- **Dev scenario** `draft_complete`: a league forced through all 25 rounds, so it has
  boards right after seeding.

## User Stories And Acceptance Criteria
### R1. Generation
1. When the last group finishes, in the same transaction as that pick:
   - the league becomes `in_progress`;
   - one layout is written (25 rounds to 25 distinct positions, round 1 at 12);
   - every member gets 25 board squares, one per position, each holding that
     member's pick for the round mapped there;
   - `draft_completed` is appended.
2. Generation happens once per league. Calling it again changes nothing.
3. If any member does not have exactly 25 picks, or the league has no clocks, the
   transaction fails with `board_generation_failed` and nothing is written.
4. Every member's board uses the same layout. Different leagues usually get different
   layouts.
### R2. Data rules
1. A board square's square is one of that player's picks in the league, and its round
   matches that pick.
2. No position repeats within a player's board, and no round repeats.
3. Layouts and board squares cannot be updated. They are removed only when the league
   is deleted.
4. Members read every layout and board in their league; non-members read nothing;
   nobody writes directly. The generation function is not executable by `anon` or
   `authenticated`.
### R3. The board page
1. `/leagues/[leagueId]/board` is for members only (otherwise not found). Before the
   draft is complete, it says boards appear when the draft ends, with a link to the
   draft room while drafting.
2. Once complete, it shows the viewer's board as a 5x5 grid. Each cell shows the
   square's text and its round. The center is marked as the round-1 pick.
3. A selector switches to any other member's board (names in league order, "(you)" on
   the viewer). The choice is in the URL (`?player=<userId>`), so it can be linked.
   An unknown player falls back to the viewer.
4. The grid fits a 360px screen (cells wrap text; the card is square on wide screens)
   and works with a keyboard and a screen reader (a table with row and column
   headers, or a list with positions).
5. The league nav shows a Board tab once the league is `in_progress`.
### R4. End of draft surfaces
1. The draft room's complete state and the big screen's complete state show "Boards
   are ready" with a link to the board page.
2. The `draft_completed` event text reads "The draft is complete. Boards are ready."
### R5. Backfill
1. After the migration, every league that is `in_progress` has a layout and boards.
### R6. Dev scenario
1. `draft_complete`: 15 players in 3 groups, every round forced, so the league is
   complete with boards after seeding.

## Out Of Scope
- PNG export, CSV export and board styling beyond the basic grid (F11).
- Marking squares as they happen during the year.
- Showing boards on the big screen.
