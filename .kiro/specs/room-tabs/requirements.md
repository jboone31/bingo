# Draft Room Tabs: Requirements

A change to F8 (draft room), from player feedback: switch between Pool and Queue and
use the full width for each, instead of the pool beside the queue.

## Decisions Recorded

- The tabs phones already had (Pool, Queue, Picks, Feed) now show at every width. One
  panel at a time, each using the full width. The side-by-side wide layout is removed.
- The open tab is remembered per browser (`localStorage`, key `bingo.draftRoom.tab`).
  The server render and the hydration pass use Pool; the saved tab appears right after.
- No extra cue for a hidden tab. The banner and the pinned your-turn bar show on every
  tab, and the Queue tab label shows its count.

## Acceptance Criteria

1. The room opens on Pool, or on the saved tab.
2. Choosing a tab shows only that panel, full width, at phone and desktop widths.
3. A reload keeps the tab. An unknown saved value falls back to Pool. Storage that is
   blocked still works for the page's lifetime.
4. Drafting, queueing, the clock and the banner behave as before on every tab.

## Out Of Scope

A layout toggle, a "Draft" shortcut on the Queue tab, per-league tab memory.
