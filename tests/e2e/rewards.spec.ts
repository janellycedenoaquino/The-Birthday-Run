import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  confirmDelete,
  monthDayIn,
  openMore,
  ownIp,
  passwordSignIn,
} from "./support";

// Its own client IP, so sign-ins don't share one per-IP budget (support.ts ownIp).
test.use(ownIp(17));

// My Rewards and the dashboard (BUILD F-4 "Tests": FR-12–FR-16, FR-21, NFR-3). One user and one
// sign-in (the per-IP sign-in limit, see onboarding.spec.ts); states come from changing the
// user's birthday and programs directly in the local database between page loads.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { adminClient, createUser, PASSWORD, sql } =
  await import("../rls/helpers");

const ZONE = "America/New_York";
const todayIn = monthDayIn;

test("My Rewards: the list, filters, pages, and the other views (FR-12–FR-16, FR-21)", async ({
  page,
}) => {
  // Nothing on S-105 asks for the device's location (NFR-3).
  await page.addInitScript(() => {
    const calls: string[] = [];
    (window as unknown as { geoCalls: string[] }).geoCalls = calls;
    Object.defineProperty(navigator, "geolocation", {
      value: {
        getCurrentPosition: () => calls.push("get"),
        watchPosition: () => calls.push("watch"),
      },
    });
  });

  const user = await createUser("e2e-rewards");
  const admin = adminClient();
  const setBirthday = async (b: { month: number; day: number }) => {
    const { error } = await admin
      .from("profiles")
      .update({ birth_month: b.month, birth_day: b.day, time_zone: ZONE })
      .eq("id", user.id);
    if (error) throw new Error(error.message);
  };

  // 22 programs: one lasting only the birthday, the rest the whole birth month.
  const db = sql();
  const oneDay = await db<{ id: string; name: string }[]>`
    select id, name from public.retailers
    where retired_at is null and timing_type = 'from_birthday' and days_after = 1
    order by id limit 1`;
  const month = await db<{ id: string; name: string }[]>`
    select id, name from public.retailers
    where retired_at is null and timing_type = 'birth_month' order by id limit 21`;
  await db.end();
  expect(oneDay).toHaveLength(1);
  expect(month).toHaveLength(21);
  const ids = [oneDay[0]!.id, ...month.map((m) => m.id)];
  await setBirthday(todayIn(ZONE));
  const { error } = await admin
    .from("enrollments")
    .insert(ids.map((retailer_id) => ({ user_id: user.id, retailer_id })));
  if (error) throw new Error(error.message);

  await passwordSignIn(page, user.email, PASSWORD);
  await expect(page).toHaveURL(/\/rewards$/);

  // Decision 0018: sign-in lands on My Rewards; its header holds FR-21 (no pickups yet), and
  // the two cards show the run's progress and what's open.
  await expect(
    page.getByText("No pickups yet this Birthday Run."),
  ).toBeVisible();
  await expect(page.getByText("0/22")).toBeVisible();
  await expect(page.getByText("22 left to pick up")).toBeVisible();
  // The big card says how many end soon: the 1-day reward ends today, and in a month's last 3 days
  // the 21 birth-month ones end too (today + 3 days falls in the next month).
  const monthEndsSoon = todayIn(ZONE, 3).month !== todayIn(ZONE).month;
  // On a month's last day the 21 birth-month rewards also end today, so all 22 tie on days left
  // and sort by name (my-rewards.ts), and "Ends within 1 day" keeps all 22.
  const lastDayOfMonth = todayIn(ZONE, 1).month !== todayIn(ZONE).month;
  const firstName = lastDayOfMonth
    ? [oneDay[0]!.name, ...month.map((m) => m.name)].sort((a, b) =>
        a.localeCompare(b),
      )[0]!
    : oneDay[0]!.name;
  await expect(
    page.getByText(
      monthEndsSoon ? "22 end in the next 3 days" : "1 ends in the next 3 days",
    ),
  ).toBeVisible();
  // The old dashboard address goes here too.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/rewards$/);

  // Signed in, the landing page sends you to My Rewards, and so does the name (decision 0018).
  await page.goto("/");
  await expect(page).toHaveURL(/\/rewards$/);
  await expect(
    page.getByRole("banner").getByRole("link", { name: "The Birthday Run" }),
  ).toHaveAttribute("href", "/rewards");

  // Birthday today: the header, the counts, 20 per page, the 1-day reward first (FR-12, FR-14).
  await expect(
    page.getByRole("heading", { name: "Happy birthday", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Showing 22 of 22")).toBeVisible();
  const cards = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(cards).toHaveCount(20);
  await expect(cards.first()).toContainText(firstName);
  await expect(cards.first()).toContainText("Last day");
  await expect(cards.first()).toContainText("Ends soon");
  await expect(cards.first()).toContainText("some brands end it at midnight");

  // "Show more" is a plain link: the next page renders the first two pages (FR-13).
  await page.getByRole("link", { name: "Show more" }).click();
  await expect(cards).toHaveCount(22);
  await expect(page.getByRole("link", { name: "Show more" })).toHaveCount(0);

  // "Ends within 1 day" keeps only the 1-day reward; filters and the count combine (FR-13).
  await page
    .getByRole("navigation", { name: "Ends within" })
    .getByRole("link", { name: "1 day" })
    .click();
  await expect(
    page.getByText(lastDayOfMonth ? "Showing 22 of 22" : "Showing 1 of 22"),
  ).toBeVisible();
  await expect(cards).toHaveCount(lastDayOfMonth ? 20 : 1);

  // Mark one picked up (FR-17): it leaves the list, and "Undo" brings it back (FR-18).
  await page.goto("/rewards");
  const target = cards.nth(1);
  const name = (
    await target.getByRole("heading", { level: 3 }).innerText()
  ).trim();
  await target.getByRole("button", { name: "Mark picked up" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: `Got your ${name} treat!` }),
  ).toBeVisible();
  await dialog.getByLabel("Anything else?").fill("Free cupcake");
  await dialog.getByLabel("Where?").fill("Main St");
  await dialog.getByRole("button", { name: "Mark picked up" }).click();
  await expect(page.getByText(`${name} picked up.`)).toBeVisible();
  await expect(page.getByText("Showing 21 of 21")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Pickup undone.")).toBeVisible();
  await expect(page.getByText("Showing 22 of 22")).toBeVisible();

  // Again, then History shows it with note and place under this year's Birthday Run (FR-19).
  await page
    .getByRole("heading", { name, level: 3 })
    .locator("xpath=ancestor::li")
    .getByRole("button", { name: "Mark picked up" })
    .click();
  // A "How did it go?" tap goes into the note's first line (decision 0023).
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Easy", exact: true })
    .click();
  await page.getByRole("dialog").getByLabel("Anything else?").press("End");
  await page
    .getByRole("dialog")
    .getByLabel("Anything else?")
    .pressSequentially("\nFree cupcake");
  await expect(
    page.getByRole("dialog").getByLabel("Anything else?"),
  ).toHaveValue("Easy\nFree cupcake");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Mark picked up" })
    .click();
  await expect(page.getByText(`${name} picked up.`)).toBeVisible();
  // A second pickup of the same reward isn't possible: it's no longer in the list.
  await expect(page.getByRole("heading", { name, level: 3 })).toHaveCount(0);

  await page.goto("/rewards");
  await expect(
    page.getByText(/^1 picked up this Birthday Run · /),
  ).toBeVisible();
  await page.goto("/history");
  await expect(
    page.getByRole("heading", { name: /^\d{4} Birthday Run$/ }).first(),
  ).toBeVisible();
  const entry = page.getByRole("listitem").filter({ hasText: name });
  await expect(entry).toContainText("Free cupcake");

  // Edit the note (FR-20).
  await openMore(entry, `More for ${name} pickup`);
  await entry
    .getByRole("button", { name: `Edit note and place for ${name}` })
    .click();
  // Issue #129: the same sticky note as marking it picked up, starting from the saved note.
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: `Got your ${name} treat!` }),
  ).toBeVisible();
  await page
    .getByRole("dialog")
    .getByLabel("Anything else?")
    .fill("Two cupcakes");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Pickup saved.")).toBeVisible();
  await expect(entry).toContainText("Two cupcakes");

  // Delete asks first, with "Cancel" focused; confirming removes it and the reward is back (FR-20).
  await entry.getByRole("link", { name: `Delete ${name} pickup` }).click();
  await confirmDelete(page, "Delete this pickup?");
  await expect(page.getByText("Pickup deleted.")).toBeVisible();
  await expect(
    page.getByText(
      "No pickups yet. Mark a reward picked up and it shows here.",
    ),
  ).toBeVisible();
  await page.goto("/rewards");
  await expect(page.getByText("Showing 22 of 22")).toBeVisible();

  // The no-JS delete path: "Delete" links to ?confirm=<id>, which shows C-108's text and a form.
  const { data: seeded } = await admin
    .from("pickups")
    .insert({
      user_id: user.id,
      retailer_id: ids[1]!,
      picked_up_on: new Date().toISOString().slice(0, 10),
    })
    .select("id")
    .single();
  await page.goto(`/history?confirm=${seeded!.id}`);
  const block = page.getByRole("region", { name: "Delete this pickup?" });
  await expect(block).toBeVisible();
  await block.getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByText(
      "No pickups yet. Mark a reward picked up and it shows here.",
    ),
  ).toBeVisible();
  // Someone else's or a made-up ID shows no confirmation at all.
  await page.goto("/history?confirm=00000000-0000-4000-8000-000000000000");
  await expect(
    page.getByRole("region", { name: "Delete this pickup?" }),
  ).toHaveCount(0);

  // Three months ahead: M-207 with the opening date, and no list in the page (FR-15).
  await setBirthday(todayIn(ZONE, 92));
  await page.goto("/rewards");
  await expect(
    page.getByText(
      /^Your rewards open on .+\. Add programs or plan your run now\.$/,
    ),
  ).toBeVisible();
  await expect(page.getByText(/days until your birthday$/)).toBeVisible();
  await expect(page.getByLabel("Search rewards")).toHaveCount(0);

  // No programs (FR-16, decision 0018): the count stays, plus "No programs yet" with 4 popular
  // brands to add right here; adding one brings the list back.
  await admin.from("enrollments").delete().eq("user_id", user.id);
  await setBirthday(todayIn(ZONE));
  await page.goto("/rewards");
  const none = page.getByRole("region", { name: "No programs yet" });
  await expect(none).toBeVisible();
  await expect(none.getByRole("listitem")).toHaveCount(4);
  await expect(page.getByText("open now")).toBeVisible();
  await none.getByRole("button", { name: /^Add / }).first().click();
  await expect(page.getByRole("heading", { name: /^Open now/ })).toBeVisible();

  expect(
    await page.evaluate(
      () => (window as unknown as { geoCalls: string[] }).geoCalls,
    ),
  ).toEqual([]);
});
