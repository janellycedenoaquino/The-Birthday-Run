# 0029. A reward whose length isn't stated is stored as birthday-day only

Date: 2026-11-28 · Status: accepted (owner, 2026-11-28: "if it doesn't say how long it lasts,
let's make it for day of birthday. Those are potential presents lost because we haven't added
them." Rows whose pages show no reward stay held back, not deleted.)

## Context
F-14's first pass (PRs #31–#41, checked 2026-11-23) held back 87 retailers in
`data/retailers-unverified.csv`. Most were held back because the brand's own page confirms a
birthday reward but doesn't say how long it lasts, so FR-11's timing couldn't be filled from an
official source. One row with that gap, Regal, was stored "on the safe side" instead: the birthday
only. The two rules disagreed, and the strict one hid rewards that do exist.

## Decision
- **Reward confirmed on an official page, length not stated:** the row goes live with the shortest
  window FR-1 accepts: `timing_type` `from_birthday`, `days_before` empty, `days_after` 1 (the
  birthday itself), as Regal is stored. If the page says "birthday month", the row uses
  `birth_month`, since that is stated.
- The reward text stays the reward only; the PR for each batch lists which rows were stored this
  way.
- **No birthday reward on any official page:** the row stays held back in
  `data/retailers-unverified.csv` (not deleted), so the Android app check (#21) can still recover
  it. A row is deleted only when an official page says the program ended (F-14 step 4).
- The other F-14 rules are unchanged: only the brand's own pages are sources, and every live row
  has a `source_url` and `last_checked_on`.

## Alternatives considered
- **Strict, as in the first pass:** only rows with stated dates go live. Rejected by the owner: it
  hides real rewards.
- **Guess a typical length (for example 7 days):** shows a longer window than the brand promises,
  so a user could arrive after the reward ended. Birthday-only can only be too short, never too long.
- **Delete rows with no reward shown:** rejected by the owner; the reward may exist in the app only.

## Consequences
- More retailers go live. A user may see a shorter window than the brand really gives; that is the
  safe direction (they go early, not late).
- A later check that finds the real length simply widens the row.
- BUILD F-14 step 2 points here.
