# F11: Board View And Export. Design
No migration. Everything F11 reads exists (F7 picks, F10 boards).

## Pure Logic: `lib/boards/`
- `export.ts`:
  - `RESULT_COLUMNS` (the header);
  - `resultRows(input)`, where `input` has the groups (number, members with names),
    the picks, the board positions by user and round, and the pool. It returns string
    rows: drafted first (group, then pick), then undrafted (squares in no pick, in pool
    order);
  - `safeCell(value)` prefixes `'` when the value starts with `=`, `+`, `-` or `@`;
  - `resultsCsv(input)` is `serializeCsv([RESULT_COLUMNS, ...rows.map(safe)])`;
  - `fileSlug(...parts)` lowercases, turns runs of anything other than letters and
    digits into `-`, trims the dashes, caps the length at 60, and falls back to
    `board`.
- `fit.ts`: `textSize(length)` returns `"lg" | "md" | "sm"` (at most 40 characters is
  `lg`, at most 90 is `md`, else `sm`). The page and the image share it.
- `truncate(text, max)` (in `fit.ts`) uses an ellipsis, for the image. It uses about
  120 characters at `sm`.

## Server
- `lib/boards/results.ts` (server-only, postgres.js): `readResults(tx, leagueId,
  userId)`. It reads in one repeatable-read, read-only transaction (as the room
  snapshot does), and checks membership in the same transaction. It returns null for a
  non-member or a league without boards. It reads:
  - the league name;
  - the groups and their members with names;
  - the picks;
  - the board squares;
  - the pool.

  It feeds `resultRows`.
- `lib/boards/image.ts` (server-only): `readBoardForImage(tx, leagueId, viewerId,
  playerId)` returns `{ leagueName, playerName, squares }`, or null under the same
  rules.
- `GET /api/leagues/[leagueId]/results.csv`: uses `handle`, runs `readResults`, and
  returns `new Response(csv, { headers: { content-type: "text/csv; charset=utf-8",
  content-disposition: attachment; filename="<slug>-draft-results.csv", cache-control:
  no-store } })`. A UTF-8 BOM is prepended so Excel reads accents correctly.
- `GET /api/leagues/[leagueId]/board/png?player=` (Node runtime): uses `handle`, then
  `readBoardForImage`, then `new ImageResponse(<BoardImage …/>, { width: 1200, height:
  1400, headers })` from `next/og`. `player` must be a UUID if it is given (otherwise
  400).
- `components/boards/BoardImage.tsx`: plain JSX with inline styles only (what Satori
  supports: flex, no grid). It is the one place outside CSS Modules that holds
  colours, as numbers copied from `tokens.css` dark values into a `IMAGE_COLORS`
  constant with a comment. The token test scans only `.module.css`, and a new test
  checks that `IMAGE_COLORS` matches the dark tokens in `tokens.css`, so the two cannot
  drift.

## UI
- `components/boards/BoardCard.tsx`: a polished table with a header slot, cell
  classes from `textSize`, the round label, and the center marked. Styles use tokens
  only.
- `components/boards/BoardHeader.tsx`: the player and league, plus `ButtonLink`s that
  download the PNG and CSV. These are plain `<a href download>` links, which the
  shared `ButtonLink` gets as a `download` variant prop.
- Big screen: `ScreenBoards.tsx` takes the player list from `state.groups` (names and
  ids) and fetches the board squares through the browser Supabase client (RLS,
  `board_squares` embedding `submissions`). It shows `BoardCard` large, with
  Previous, Next and Auto (10 s, `setInterval`). `BigScreen`'s complete view gets a
  Grids/Boards toggle.
- Overview (`app/(app)/leagues/[leagueId]/page.tsx`):
  - `in_progress` shows "See the boards" (primary, large), "Draft results"
    (secondary link to the room) and "Big screen";
  - `drafting` is unchanged.

## Testing Plan
- **Property tests** (`lib/boards/export.test.ts`):
  - Every pick appears once as a drafted row.
  - Every pool square with no pick appears once as undrafted, and no square in any
    pick does.
  - Rows always have 12 cells.
  - `safeCell` never leaves a leading `=`, `+`, `-` or `@`.
  - The CSV parses back (`parseCsv`) to the same cells.
  - `fileSlug` is always within `[a-z0-9-]` and at most 60 characters.
- **Example tests:** the column order, the board row and column for a pick at a known
  position, `textSize` boundaries, and `truncate`.
- **Route tests** (mocked readers):
  - CSV: the headers (type, disposition, no-store), the body has a BOM, 401, and 404.
  - PNG: 400 for a bad `player`, 404, and the `content-type` is `image/png` (the real
    `ImageResponse` renders in the test; if that proves heavy in Vitest, it is mocked
    and an integration-style smoke render is kept).
- **Component tests:**
  - The board text-size classes, the header buttons, and their hrefs.
  - The big-screen Boards view: Previous, Next, wrap-around and auto-advance (fake
    timers).
  - The overview buttons by status.
  - `IMAGE_COLORS` against the tokens.
- **Integration** (`test/integration/boardExport.integration.test.ts`):
  - `readResults` on a forced full draft with extra pool squares gives every pick and
    the undrafted squares, and refuses a non-member.
  - `readBoardForImage` returns 25 squares and refuses a non-member.
- **Manual (the user):**
  - Download the PNG on the laptop and the phone, and check it reads well.
  - Open the CSV in a spreadsheet.
  - Board page polish at 360px and desktop.
  - The big screen's Boards view.
  - The overview after the draft.

## Steering Updates
- `draft-rules.md`: everyone may export the CSV, and it includes undrafted squares.
- `product.md`: settle the CSV question.
- `tech.md`: settle "PNG in browser or server" (server, `next/og`).
- `conventions.md`: the image's colours are an exception to tokens-only, checked by a
  test.
- `structure.md`: the routes and modules.
- `roadmap.md`: F11 done, and the handoff (what is left: marking squares, out of
  scope).
