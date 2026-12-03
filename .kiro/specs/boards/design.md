# F10: Board Generation. Design
## Data Model
Migration `0014_boards.sql`:
```sql
create table public.board_layouts (
  league_id uuid not null references public.leagues (id) on delete cascade,
  round int not null check (round between 1 and 25),
  position int not null check (position between 0 and 24),
  created_at timestamptz not null default now(),
  primary key (league_id, round),
  constraint board_layouts_one_position unique (league_id, position),
  constraint board_layouts_center check ((round = 1) = (position = 12))
);

create table public.board_squares (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null,
  user_id uuid not null,
  position int not null check (position between 0 and 24),
  round int not null check (round between 1 and 25),
  submission_id uuid not null,
  created_at timestamptz not null default now(),
  constraint board_squares_member_fkey foreign key (league_id, user_id)
    references public.league_members (league_id, user_id) on delete cascade,
  constraint board_squares_submission_fkey foreign key (league_id, submission_id)
    references public.submissions (league_id, id) on delete cascade,
  constraint board_squares_layout_fkey foreign key (league_id, round)
    references public.board_layouts (league_id, round) on delete cascade,
  constraint board_squares_one_position unique (league_id, user_id, position),
  constraint board_squares_one_round unique (league_id, user_id, round)
);
```
- The index for the policy and reads is the `(league_id, user_id, position)` unique
  index.
- RLS on both tables, with member select policies (`is_league_member`). Revoke
  everything, then grant select to `authenticated`.
- `boards_immutable` (before update on both tables) raises.
- `generate_boards(p_league uuid)` (security definer, internal):
  1. If a layout exists, return (idempotent).
  2. Check that every member has exactly 25 picks with rounds 1 to 25, and that the
     league has clocks. Otherwise raise `board_generation_failed`.
  3. Insert the layout: round 1 at 12, and rounds 2 to 25 assigned to the other 24
     positions in `order by random()`.
  4. Insert the board squares from `draft_picks` joined to the layout on round, one
     row per pick.
- `draft_complete_if_done` is replaced (same signature): after setting
  `in_progress`, it calls `generate_boards`, then appends `draft_completed`.
- Backfill: `perform generate_boards(id)` for every `in_progress` league without a
  layout.
- Execute is revoked from `public`, `anon` and `authenticated`.

## Pure Logic: `lib/boards/`
- `layout.ts`:
  - `CENTER = 12`;
  - `positionOf(row, col)` and `cellOf(position)`;
  - `isValidLayout(map)`, true when there are 25 distinct positions and round 1 is at
    the center;
  - `boardGrid(squares)` returns 5 rows by 5 cells.
- `read.ts` (server-only, RLS):
  - `getBoard(leagueId, userId)` returns the 25 squares with text, submitter and
    round, by position;
  - `getBoardPlayers(leagueId)` lists members who have a board, with names.

## UI
- `app/(app)/leagues/[leagueId]/board/page.tsx`:
  - members only;
  - the state before completion (with a link to the room while drafting);
  - when complete, reads `?player`, falls back to the viewer, and renders the player
    selector and `BoardCard`.
- `components/boards/BoardCard.tsx`: a `<table>` with 5 rows of 5 cells. Each cell has
  the square text, the round as a small label, and "Center: round 1" on the middle
  cell. Styles use tokens only. Square cells use `aspect-ratio: 1` on wide screens,
  and text wraps.
- `components/boards/PlayerSelect.tsx`: a client select that does `router.replace`
  with `?player=`.
- The league layout's SubNav adds Board when the status is `in_progress`.
- The draft room's complete state (`DraftBanner` "complete") and `BigScreen`'s complete
  view add a "Boards are ready" link.
- `describeEvent`: `draft_completed` reads "The draft is complete. Boards are ready."

## Dev Scenario
`draft_complete`: as `draft_started`, with `advanceRounds: 25`. Seeding runs
`dev_draft_advance` with 25 x 5 picks per group, which finishes every group, calls
completion and generates boards. The scenario test is relaxed so `advanceRounds` may
be 25 when the groups are equal.

## Testing Plan
- **Property tests:**
  - For random layouts built like the SQL (a center of 12 and a shuffle of the other
    24), `isValidLayout` holds, and `boardGrid` puts every square at
    `cellOf(position)`.
  - `positionOf` and `cellOf` are inverses.
- **Integration** (`test/integration/boards.integration.test.ts`):
  - A forced full draft gives one valid layout, 25 squares per member that match their
    picks by round, and the same layout for everyone.
  - A second call changes nothing.
  - Updates are refused.
  - A member reads and a non-member doesn't; direct writes fail.
  - Generation with a missing pick raises.
  - Two leagues are not always given the same layout (three leagues, at least two
    differing).
  - The backfill covers an already completed league (simulated by deleting its layout
    and calling the backfill statement).
  - Deleting the league cascades.
- **Component and page tests:**
  - The board grid renders 25 cells with the center marked.
  - The player selector updates the URL.
  - The page's states (not started, drafting, complete, unknown player falls back).
  - The SubNav Board tab.
  - The end-of-draft links.
- **Manual (the user):**
  - `draft_complete`: your board and others'.
  - 360px and desktop.
  - Finish a live draft (bots Instant) and follow "Boards are ready".

## Steering Updates
- `structure.md`: migration 0014, `lib/boards/`, `components/boards/`, and the board
  page and tab.
- `roadmap.md`: the status, F11 now covers export and polish, and the handoff
  (`board_squares`, `getBoard`).
- `draft-rules.md`: everyone can see every board once generated.
