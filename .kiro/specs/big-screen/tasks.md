# F9: Live Feed And Big Screen. Tasks
- [ ] 1. Engine: watchable bots
  - [ ] 1.1 Model `botSeconds` in `lib/draft/engine.ts`, with property tests. _R8.2_
  - [ ] 1.2 `supabase/migrations/0012_dev_bot_delay.sql` (column, checks,
        `draft_turn_deadline`, replaced `draft_record_pick` and `settle_league`). Dry
        run, then `npm run db:migrate`. _R8_
  - [ ] 1.3 Integration tests in the draft engine suites. _R8.2_
  - [ ] 1.4 Dev draft `bot_delay` action and route tests; DevDraftPanel select. _R8.1_
- [ ] 2. Pure logic (`lib/screen/`)
  - [ ] 2.1 `feed.ts`, `moments.ts`, `view.ts` with example and property tests. _R2 to
        R5_
- [ ] 3. Room feed
  - [ ] 3.1 `useRoom` exposes events; `RoomFeed` with filter and "Show more"; Feed tab
        and wide panel; tests. _R5_
- [ ] 4. Screen
  - [ ] 4.1 `(screen)` route group layout and page (members only, not started). _R1_
  - [ ] 4.2 `BigScreen`, `ScreenHeader`, `GroupColumn`, `AllGroups`, `OneGroup`,
        `PickMoment`, `ScreenComplete`, `useWakeLock`, styles. _R1 to R7_
  - [ ] 4.3 Component tests. _R1 to R7_
  - [ ] 4.4 "Big screen" links in the room and on the overview. _R1.5_
- [ ] 5. Dev scenario
  - [ ] 5.1 `devBotSeconds` plan field, `draft_screen`, seeding, scenario tests. _R8.3_
- [ ] 6. Steering and verification
  - [ ] 6.1 Update `structure.md`, `conventions.md`, `roadmap.md`.
  - [ ] 6.2 `npm run typecheck`, `lint`, `format:check`, `test`, `build`, and
        `npm run test:integration -- draftEngine draftRoom`.
  - [ ] 6.3 Manual (user): `draft_screen` full screen on the laptop: two groups play
        out, cards appear one at a time, chime with sound on. _R2, R4, R6_
  - [ ] 6.4 Manual (user): switch to one group and back; reload with `?group=2`.
        _R3_
  - [ ] 6.5 Manual (user): reduced motion; the TV if available (readability across
        the room). _R4.3, R1_
  - [ ] 6.6 Manual (user): finish a draft (bots, expire your turns) and page through
        the final grids. _R7_
  - [ ] 6.7 Manual (user): the room's Feed tab on the phone, with the group filter and
        "Show more". _R5_
