# CSV Duplicates: Tasks

- [x] 1. `lib/pool/duplicates.ts` (`textKey`, `dropDuplicates`) with example and
  fast-check tests (1, 2)
- [x] 2. `listSubmissionTexts` query and integration test
- [x] 3. Import route dedupes; preview and result carry `skipped`; no event for zero
  rows; cap uses new rows only (1 to 5)
- [x] 4. `ImportCsvPanel` shows skips, hides Import when nothing is new
- [x] 5. Steering updated; typecheck, lint, format, test, build
- [ ] 6. Manual (user): upload a CSV with a repeated row and a row already in the pool;
  the preview and the toast report the skips; uploading the same file again shows
  "0 squares ready" with no Import button
