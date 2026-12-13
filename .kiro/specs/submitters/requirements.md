# Multiple Submitters: Requirements

A change to F3 and F4 (pool). One square can have several submitters, and players
can filter the pool by one name.

## Decisions Recorded

- Delimiter is a semicolon (`;`). Not a comma, because CSV columns use commas.
- Names stay in the one Submitter field and the one `submitter` CSV column. No new
  table. The stored text is normalized to `Sam; Alex`.
- Normalizing on save: split on `;`, trim each name and collapse inner whitespace,
  drop empty names, drop case-insensitive duplicates (first spelling wins), rejoin
  with `; `.
- The filter matches a whole name, ignoring case. `Sam` matches `Sam; Alex` but not
  `Samantha`.
- The limit rises from 60 to 120 characters, measured after normalizing.
- Existing rows are not rewritten. A row with no `;` is one name.
- The results CSV keeps the stored `Sam; Alex` text.

## User Stories

### 1. Admin enters several submitters

1.1 When adding or editing a square, the admin can type `Sam; Alex` in Submitter.
1.2 The CSV `submitter` column accepts the same form, and the import preview shows
the normalized text.
1.3 `Sam;Alex ; sam` is saved as `Sam; Alex`. Empty parts are dropped, so `;;` and
` ; ` give an empty submitter.
1.4 A submitter over 120 characters after normalizing is refused with
`invalid_submitter`.

### 2. Players see every submitter

2.1 Pool, queue and draft room rows show "by Sam, Alex". A blank submitter still
shows "by Unknown".
2.2 Sorting by Submitter uses the stored text.

### 3. Players filter by submitter

3.1 The pool filter bar has a Submitter dropdown listing each distinct name with the
number of squares that include it. It is hidden when no square has a submitter.
3.2 Choosing a name shows every square that includes it, alone or with others.
3.3 The filter combines with category, search and sort, and appears in the URL as
`by=<name in lower case>`.
3.4 In the draft room the same filter works in the browser, over the squares still
draftable in your group (or all, with "Include drafted squares").
3.5 Counts and options follow the same availability rule as categories.
3.6 Unknown or malformed `by` values never break the page.

## Out Of Scope

- A per-person page or stats, renaming a person across squares, or merging spellings.
- Players entering their own submitters.
