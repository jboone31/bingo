# F11: Board View And Export. Tasks
- [ ] 1. Pure logic
  - [ ] 1.1 `lib/boards/export.ts` (`resultRows`, `safeCell`, `resultsCsv`,
        `fileSlug`) with property tests. _R2_
  - [ ] 1.2 `lib/boards/fit.ts` (`textSize`, `truncate`) with tests. _R1.3, R3.2_
- [ ] 2. Server
  - [ ] 2.1 `lib/boards/results.ts` and `lib/boards/image.ts`. _R1, R2_
  - [ ] 2.2 `GET .../results.csv` with route tests. _R2_
  - [ ] 2.3 `BoardImage` and `GET .../board/png` with route tests; `IMAGE_COLORS`
        test. _R1_
  - [ ] 2.4 `test/integration/boardExport.integration.test.ts`. _R1, R2_
- [ ] 3. UI
  - [ ] 3.1 `BoardCard` polish, `BoardHeader` with downloads (`ButtonLink`
        `download`). _R3_
  - [ ] 3.2 Big screen Boards view (`ScreenBoards`). _R4_
  - [ ] 3.3 Overview buttons after the draft. _R5_
  - [ ] 3.4 Component tests. _R3 to R5_
- [ ] 4. Steering and verification
  - [ ] 4.1 Update `draft-rules.md`, `product.md`, `tech.md`, `conventions.md`,
        `structure.md`, `roadmap.md`.
  - [ ] 4.2 `npm run typecheck`, `lint`, `format:check`, `test`, `build`, and
        `npm run test:integration -- boardExport boards`.
  - [ ] 4.3 Manual (user): on `draft_complete`, download your PNG and another
        player's, on the laptop and the phone. _R1_
  - [ ] 4.4 Manual (user): open the CSV in a spreadsheet; check the undrafted rows and
        that nothing runs as a formula. _R2_
  - [ ] 4.5 Manual (user): the board page at 360px and desktop with long squares.
        _R3_
  - [ ] 4.6 Manual (user): the big screen's Boards view with Auto. _R4_
  - [ ] 4.7 Manual (user): the overview after the draft leads to the boards. _R5_
