# CSV Duplicates: Requirements

A change to F3 (pool). A CSV upload no longer adds squares that duplicate others.

## Decisions Recorded

- A duplicate is the same text ignoring capitalization and extra spaces. Submitter and
  category are not compared.
- Checked against the league's existing pool and against earlier rows in the same file.
  The first row of repeated text is kept.
- A duplicate row is skipped and counted. The upload still succeeds. Invalid rows still
  fail the whole upload.
- Adding one square with the form is not checked.
- No merging of submitters into the existing square.

## Acceptance Criteria

1. The preview reports "N duplicates skipped" and the ready count excludes them.
2. The import adds only the new rows and reports the skipped count.
3. If every row is a duplicate nothing is added, no activity event is written, and the
   panel offers no Import button.
4. The pool cap counts only the rows that would be added.
5. A repeated request id still imports once.

## Out Of Scope

Merging submitters, a duplicate check on the add form, removing existing duplicates.
