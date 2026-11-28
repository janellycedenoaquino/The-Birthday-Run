# 0027. Phone reward cards show the logo and name only; food is green, beauty pink

Date: 2026-11-28 · Status: accepted (owner, 2026-11-28: picked the design from a rendered
before/after; chose one hint for the page over a "Tap for more" line on every card, and the
timing: gone on the first tap or after 10 seconds)

## Context
Decision 0016 shows a card's brand and reward on hover. Phones have no hover, so touch and narrow
screens always showed the name and the gift text under each logo. On a phone that looked crowded
(issue #109). The signed-in category chips also had Food & drink in pink and Beauty in green, the
opposite of what the owner wanted.

## Decision
- **Phone cards** (touch screens and screens under 640 px): the logo and the store name only. The
  reward and "Needs a purchase" stay in the HTML, visually hidden (`sr-only`), so screen readers
  still read them in each card's link. Google indexes the phone
  version of a page, and text hidden with CSS is still read; text removed from the page would not
  be. Each brand page (S-104) still carries the full reward for search. Desktop keeps the hover.
- **One hint, not one per card:** a "Tap any logo for more" pill (M-323) at the bottom of the
  screen, above the phone tab bar. It shows once per browser and goes away on the first tap
  anywhere, or after 10 seconds. A "seen" flag in `localStorage` remembers it (no personal data;
  if storage is blocked it shows each time). It is `aria-hidden`: screen readers already hear the
  reward in each card's link.
- **Category colours swapped:** Food & drink is mint (`#d3f5e1`) and Beauty is pink (`#ffd6e5`),
  on the chips and the brand page's logo panel alike (one variable each, `--cat-*`).

## Alternatives considered
- A "Tap for more ›" line on every card: rendered and rejected by the owner as repetitive.
- Removing the reward text from phone cards entirely: cleaner HTML, but the Discover page would
  lose that text in Google's phone-first index.
