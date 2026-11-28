import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { watchCsp } from "./support";

// Discover and enrollment in a real browser (BUILD F-3 "Tests": FR-2, FR-3, FR-4, FR-8, D3, decision 0017).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { sql } = await import("../rls/helpers");

test("signed out: every non-retired retailer, the sign-up prompt, and a 404 for retired ones (FR-2, D3, decision 0017)", async ({
  page,
}) => {
  const violations = await watchCsp(page);
  const db = sql();
  const [{ total } = { total: 0 }] = await db<{ total: number }[]>`
    select count(*)::int as total from public.retailers where retired_at is null`;
  const [notPopular] = await db<{ id: string; name: string }[]>`
    select id, name from public.retailers
    where retired_at is null and not is_popular order by id limit 1`;
  const [retired] = await db<{ id: string }[]>`
    select id from public.retailers where retired_at is not null order by id limit 1`;
  await db.end();

  await page.goto("/discover");
  await expect(
    page.getByRole("heading", {
      name: "Every birthday reward, in one place.",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(`${total} brands with a birthday treat`),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(total);
  await expect(page.getByRole("heading", { name: "Starbucks" })).toBeVisible();
  await expect(
    page.getByText("Sign up free to track the rewards you're in", {
      exact: false,
    }),
  ).toBeVisible();
  // No toggles signed out.
  await expect(page.getByRole("button", { name: /^Add/ })).toHaveCount(0);

  // A non-popular retailer's page is public now, with the sign-up prompt in place of the toggle.
  expect(notPopular, "the catalogue has a non-popular retailer").toBeDefined();
  await page.goto(`/discover/${notPopular!.id}`);
  await expect(
    page.getByRole("heading", { name: notPopular!.name, level: 1 }),
  ).toBeVisible();
  // Decision 0016 (owner, 2026-11-25): a back arrow on wide screens (the breadcrumb is for
  // phones), no sign-up button beside the website link, blurred sample dates (aria-hidden)
  // with M-280, the visitor band, and no "What you need" for visitors.
  await expect(
    page.getByRole("link", { name: "Back to Rewards" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toBeHidden();
  await expect(page.getByRole("link", { name: /^Sign up free/ })).toHaveCount(
    1,
  );
  await expect(page.getByText("What you need")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Sign up to see your dates" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add/ })).toHaveCount(0);

  // From Discover, a card opens the same brand as a pop-up with its own URL; Escape goes back.
  await page.goto("/discover");
  const card = page.getByRole("link", { name: /Starbucks/ }).first();
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/discover\/starbucks$/);
  const sheet = page.getByRole("dialog", { name: "Starbucks" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Your birthday gift")).toBeVisible();
  // The first pop-up on this device hints that it scrolls (owner, 2026-11-25).
  const hint = sheet.getByText("More below");
  await expect(hint).toHaveCSS("opacity", "1");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/discover$/);
  await expect(sheet).toBeHidden();
  // Focus goes back to the card that opened it (WCAG 2.4.3).
  await expect(card).toBeFocused();

  // Retired and unknown IDs stay a 404.
  if (retired) {
    const res = await page.goto(`/discover/${retired.id}`);
    expect(res?.status()).toBe(404);
  }
  const unknown = await page.goto("/discover/no-such-retailer");
  expect(unknown?.status()).toBe(404);

  expect(violations).toEqual([]);
});

// The signed-in Discover steps run in tests/e2e/onboarding.spec.ts with its user (one sign-in).

test.describe("on a phone (decision 0027)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("cards show the logo and name only, and the tap hint shows once until the first tap", async ({
    page,
  }) => {
    const violations = await watchCsp(page);
    await page.goto("/discover");
    const card = page.getByRole("listitem").filter({ hasText: "Wingstop" });
    await expect(card.getByRole("heading", { name: "Wingstop" })).toBeVisible();
    // The reward stays in the page (search engines, screen readers) but takes no space on phones.
    const reward = card.getByText("Free birthday gift");
    await expect(reward).toBeAttached();
    expect((await reward.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);

    const hint = page.getByText("Tap any logo for more");
    await expect(hint).toBeVisible();
    await page.touchscreen.tap(195, 40);
    await expect(hint).toHaveCount(0);

    // Seen once per browser: not shown again.
    await page.reload();
    await expect(page.getByRole("heading", { name: "Wingstop" })).toBeVisible();
    await expect(hint).toHaveCount(0);
    expect(violations).toEqual([]);
  });
});
