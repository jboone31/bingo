# Multiple Submitters: Design

## Data Model (migration 0015_submitters)

- `submissions.submitter_keys text[]`, generated always as
  `string_to_array(lower(submitter), '; ')` stored, with a GIN index. A blank
  submitter gives `{}`.
- The submitter check (trimmed, at most 60) is replaced by one allowing 120.
- `available_submissions` is replaced (same body, `s.*` now includes the new column,
  added last, which `create or replace view` allows).
- `pool_submitters` and `available_pool_submitters` views (`league_id`, `key`,
  `label`, `count`), `security_invoker`, select granted to `authenticated`.
  `available_pool_submitters` reads `available_submissions`, so it follows the
  caller's group while drafting.
- No data rewrite. Names with `;` already in the data are not expected.

## Pure Logic (`lib/pool/`)

- `submitters.ts`: `splitSubmitters(value)` (trim, collapse, drop empty and duplicate
  names), `normalizeSubmitters(input)`, `submitterKey(name)` (collapse, lower case),
  `submitterKeys(value)`, `formatSubmitters(value)` ("Sam, Alex").
- `fields.ts`: `parseSubmitter` normalizes, then checks `SUBMITTER_MAX` (120) and
  control characters. `displaySubmitter` formats and falls back to "Unknown".
- `query.ts`: `PoolQuery.submitter` (`""` = all), parsed from `by`, written back as
  `by`, listed in `describeFilter`.
- `draftRoom/filter.ts`: `filterPool` keeps rows whose `submitterKeys(row.submitter)`
  include the key. `poolSubmitters(rows)` builds options with counts.

## Server

- `read.ts`: `applyFilters` adds `.contains("submitter_keys", [key])` (bound by the
  API, no string building). `listSubmitters` reads `available_pool_submitters`.
- The pool page passes `submitters` to the filter bar.

## Components

- `PoolFilterBar`: a Submitter `Select` named `by` after Category, only when options
  exist. `onApply` passes `by` through.
- `RoomPool`: computes options with `poolSubmitters(base)`.
- Form and CSV text say names are separated by semicolons.

## Testing

- Unit and fast-check: normalize is idempotent and never leaves `;` inside a name;
  `by` parsing and URL round trip; the browser filter matches whole names only.
- Component: the dropdown shows, reflects the query, and is hidden when empty.
- Integration (`submitters`): the generated column, `by` matching `Sam; Alex` but not
  `Samantha`, the views for member and non-member, the 120 limit.
