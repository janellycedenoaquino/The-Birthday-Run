# 0028. The "Add to group" dialog: picked rewards, day chips, and groups as cards

Date: 2026-11-28 · Status: accepted (owner, 2026-11-28: mixed three rendered options and asked
for one time field instead of Morning/Afternoon/Evening, bold)

## Context
Issue #112: the "Add to group" dialog on Plan (S-106 step 4) was the only Plan card with no design
of its own, a default dialog with small tabs and bare fields that didn't show which rewards were
being grouped.

## Decision
- **Header:** pink band, "Add {count} rewards to a group" (M-324), a line on what a group is
  (M-325), and the picked rewards as logo chips.
- **New group:** name (placeholder "e.g. Saturday mall run"); **Day** chips for the default pickup
  day and the next two that fall inside the plan range, plus "Other date" (M-326), which opens the
  calendar at once (owner, 2026-11-28: no second field to click), limited to the range, and then
  shows the chosen day; browsers without `showPicker` get a plain date field instead; **one time field**, bold. The button says what it does: "Add
  {count} rewards" (M-328).
- **Existing group:** "Where should they go?" (M-327) with each group as a card: date, time and
  number of stops (M-330), a line map-pin icon on a rotating pastel (no emoji, SPEC §3.6). The
  button names the group (M-329).
- **Phones:** the same dialog as a bottom sheet (like the brand sheet).
- **No server change:** the day chips aren't sent (they belong to no form, since the actions'
  schemas are strict); the chosen day goes in the same `pickupDate` field as before.
- New display helpers live in `src/lib/birthday/timing.ts` (NFR-5): `formatDate(…, "day")`
  ("Sat, Nov 28") and `formatTime("17:00")` ("5:00 PM").

## Alternatives considered
- Morning / Afternoon / Evening chips (option B): rejected by the owner, since "morning" can mean
  5 AM to one person; one time field instead.
- Existing groups as a plain radio list (before): kept as cards, so the date and size show.
