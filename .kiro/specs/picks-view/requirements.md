# Picks Tab: Per-Player View

A change to F8 (draft room), from player feedback: see only your own picks easily, and
the group table did not fit on a phone.

## Decisions Recorded

- One dropdown, "Show picks of", chooses what the Picks tab shows. It opens on **You**.
- Options: You first, then your group under a "Group N (yours)" divider, then every other
  group under its own divider. Each group lists "Everyone" then its players. You are
  listed once, as "You".
- A player's view lists the picks made so far (round, square, "(auto)") and a
  "Round N: On the clock" line when it is their turn. The heading says "(n of 25)".
- "Everyone" is the group's draft. At 960px and wider it is the table. Narrower, it is
  one block per round, in pick (snake) order, showing only rounds reached.
- The old "My picks" block and the "Show group" dropdown are gone. The big screen keeps
  its own table.
- The selection is not remembered; it resets to You on reload.
- The room's one column is `minmax(0, 1fr)` so a wide child can never push the page
  past the screen edge.

## Out Of Scope

Remembering the choice, showing all 25 rounds with blanks, a table that scrolls on phones.
