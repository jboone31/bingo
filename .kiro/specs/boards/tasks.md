# F10: Board Generation. Tasks
- [x] 1. Database
  - [x] 1.1 `supabase/migrations/0014_boards.sql` (tables, guards, RLS, grants,
        `generate_boards`, replaced `draft_complete_if_done`, backfill). Dry run, then
        `npm run db:migrate`. _R1, R2, R5_
  - [x] 1.2 `test/integration/boards.integration.test.ts`. _R1, R2, R5_
- [x] 2. Pure logic
  - [x] 2.1 `lib/boards/layout.ts` with property tests. _R2_
- [x] 3. Reads and UI
  - [x] 3.1 `lib/boards/read.ts`. _R3_
  - [x] 3.2 `BoardCard`, `PlayerSelect`, the board page, the Board tab, with tests.
        _R3_
  - [x] 3.3 "Boards are ready" in the room and on the screen; event text. _R4_
- [x] 4. Dev scenario
  - [x] 4.1 `draft_complete`, scenario tests. _R6_
- [ ] 5. Steering and verification
  - [x] 5.1 Update `structure.md`, `roadmap.md`, `draft-rules.md`.
  - [x] 5.2 `npm run typecheck`, `lint`, `format:check`, `test`, `build`, and
        `npm run test:integration -- boards draftEngine draftRoom`.
  - [ ] 5.3 Manual (user): `draft_complete`: your board, then another player's
        through the selector; reload with `?player=`. _R3_
  - [ ] 5.4 Manual (user): finish a live draft with bots set to Instant; follow
        "Boards are ready" from the room and the big screen. _R1, R4_
  - [ ] 5.5 Manual (user): the board at 360px and desktop width. _R3.4_
