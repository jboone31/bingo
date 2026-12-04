# F11: Board View And Export. Requirements
Depends on F10. Rules referenced: `draft-rules.md` (Boards), `conventions.md`
(Server Routes, Design), `product.md` (Out of Scope: marking squares).

## Decisions Recorded
- **The PNG is drawn on the server** with Next's built-in image generator (`next/og`,
  no new dependency): `GET /api/leagues/[leagueId]/board/png?player=<userId>`.
  - Every device gets the same image, and on a phone it opens as a normal picture to
    save or share.
  - It is 1200 x 1400, portrait: the league and player names, B I N G O, the 5x5 grid
    with the center highlighted, and a "Bingo Draft" footer.
  - It uses the generator's bundled font (Geist). The app's display font is not used,
    because next/font does not give a font file the generator can read; adding one
    would mean shipping a font file.
- **Everyone in the league can download the CSV**, not only the admin (settles the open
  question). Every pick and board is already visible to every member.
- **CSV contents**: one row per pick, plus one row per square that was **not drafted
  in any group** (its pick columns empty).
  - Columns:
    - group, round and pick number;
    - player;
    - square text, submitter and category;
    - auto;
    - board row and column;
    - picked at (UTC);
    - status (`drafted` or `undrafted`).
  - A cell that starts with `=`, `+`, `-` or `@` gets a leading apostrophe, so
    spreadsheets do not run it as a formula.
  - The file name comes from the league, for example
    `office-2026-draft-results.csv`.
  - A square drafted in one group but not another counts as drafted: the drafted
    rows already show which groups have it. (Listing per-group gaps would be an easy
    later change.)
- **Board polish**: the board page matches the image.
  - A header with the player and league.
  - Text that fits: smaller type for long squares.
  - The round under each square.
  - Download PNG and Download CSV buttons.
- **The big screen after the draft** gains a Boards view next to the final grids: one
  player's board at a time, with Previous and Next and an optional auto-advance every 10
  seconds.
- **The overview after the draft** leads with the boards: "See the boards" replaces "Go
  to the draft room". The draft room stays reachable (the Draft tab and a quieter
  link) as an archive, but is no longer the focus.
- **No new dev scenario**: `draft_complete` covers it.
- Marking squares during the year stays out of scope.

## User Stories And Acceptance Criteria
### R1. Board PNG
1. `GET /api/leagues/[leagueId]/board/png` returns the caller's board as a PNG.
   `?player=<userId>` returns that member's board.
2. Members only. A non-member, a league without boards, or an unknown player gives
   404. Signed out gives 401.
3. The image shows the league name, the player name, B I N G O over the columns, all
   25 squares in place with the center marked as round 1, and the footer. Long text
   is shortened to fit, ending in an ellipsis.
4. The response has `Content-Disposition: attachment` with a file name made from the
   league and player names (letters, digits and dashes), and it is not cached.
### R2. Draft results CSV
1. `GET /api/leagues/[leagueId]/results.csv` returns `text/csv` with a header row and
   a file name made from the league name. Members only, once boards exist (404
   otherwise), and not cached.
2. Columns, in order: `status, group, round, pick, player, square, submitter,
   category, auto, board_row, board_column, picked_at`.
3. Drafted rows are ordered by group, then pick. Undrafted rows come after them, in
   pool order, with only `status`, `square`, `submitter` and `category` filled.
4. Board row and column run 1 to 5, the player's board position for that pick.
   `picked_at` is ISO UTC.
5. Any cell starting with `=`, `+`, `-` or `@` begins with an apostrophe. The rest
   follows RFC 4180 (`serializeCsv`).
### R3. Board page polish
1. The board page shows a header with the player's name and the league, and Download
   PNG and Download CSV buttons (for any shown player, the PNG is that player's).
2. Each cell's text size steps down for long squares (three steps by length), so 200
   characters still fit without overflowing at 360px and on desktop.
3. Each cell shows its round under the text. The center is marked.
### R4. Big screen boards
1. When the draft is complete, the big screen offers Grids and Boards.
2. Boards shows one player's board large, with the player's name, Previous and Next,
   and "Auto" (on by default), which moves to the next player every 10 seconds. It
   wraps around at the end.
3. With reduced motion, auto-advance still works, without transitions.
### R5. Overview after the draft
1. When the league is `in_progress`, the overview's main button is "See the boards"
   (to the board page). The draft room link becomes a secondary "Draft results"
   link, and the big screen link stays.
2. While drafting, the overview is unchanged ("Go to the draft room").

## Out Of Scope
- Marking squares as they happen during the year.
- Sharing to social apps directly (the image is downloaded or opened, then shared from
  the device).
- Per-group undrafted rows in the CSV.
