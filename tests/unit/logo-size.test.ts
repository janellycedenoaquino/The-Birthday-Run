import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ASPECTS_PATH, aspectsSource } from "../../scripts/logo-aspects";
import { LOGO_ASPECTS } from "@/lib/retailers/logo-aspects";
import { fitByArea, logoBox } from "@/lib/retailers/logo-size";
import { parseRetailerCsv } from "@/lib/retailers/csv-schema";

// Issue #107: every logo looks the same size, and every live retailer has a logo.

describe("fitByArea", () => {
  it("gives a square logo and a 4:1 wordmark the same area", () => {
    const square = fitByArea(1, 150, 56);
    const wide = fitByArea(4, 150, 56);
    expect(square).toEqual({ width: 56, height: 56 });
    expect(wide).toEqual({ width: 119, height: 30 });
    expect(Math.abs(wide.width * wide.height - 150 * 56 * 0.42)).toBeLessThan(
      100,
    );
  });

  it("never goes past the box", () => {
    for (const aspect of [0.2, 0.5, 1, 2, 4, 8, 11.2, 30]) {
      const box = fitByArea(aspect, 150, 56);
      expect(box.width).toBeLessThanOrEqual(150);
      expect(box.height).toBeLessThanOrEqual(56);
    }
    expect(fitByArea(11.2, 150, 56)).toEqual({ width: 150, height: 13 });
  });

  it("treats a missing or broken shape as square", () => {
    expect(fitByArea(0, 150, 56)).toEqual(fitByArea(1, 150, 56));
    expect(fitByArea(Number.NaN, 150, 56)).toEqual(fitByArea(1, 150, 56));
    expect(logoBox("not-a-logo.png", 150, 56)).toEqual(fitByArea(1, 150, 56));
  });
});

describe("logo file shapes", () => {
  it(`keeps ${ASPECTS_PATH} up to date (run npm run logos:aspects)`, () => {
    expect(readFileSync(ASPECTS_PATH, "utf8")).toBe(aspectsSource());
  });

  it("has a logo for every retailer in the CSV", () => {
    const parsed = parseRetailerCsv(readFileSync("data/retailers.csv", "utf8"));
    if (!parsed.ok) throw new Error("data/retailers.csv has errors");
    const missing = parsed.rows.filter(
      (r) => !r.logo_file || !(r.logo_file in LOGO_ASPECTS),
    );
    expect(missing.map((r) => r.id)).toEqual([]);
  });
});
