import { describe, expect, it } from "vitest";

import { gradeTone, money, percent, periodLabel, titleCase } from "@/lib/format";

describe("format helpers", () => {
  it("formats money with and without cents", () => {
    expect(money(107.86)).toBe("$107.86");
    expect(money(107.86, { cents: false })).toBe("$108");
    expect(money(null)).toBe("$0.00");
  });

  it("formats percentages and labels", () => {
    expect(percent(0.186)).toBe("19%");
    expect(titleCase("zombie_subscription")).toBe("Zombie Subscription");
  });

  it("renders billing periods", () => {
    expect(periodLabel("2026-10-01T00:00:00Z", "2026-10-31T00:00:00Z")).toContain("Oct");
    expect(periodLabel(null, null)).toBe("Period not detected");
  });

  it("maps grades to tones", () => {
    expect(gradeTone("A")).toBe("good");
    expect(gradeTone("C")).toBe("fair");
    expect(gradeTone("F")).toBe("bad");
    expect(gradeTone(null)).toBe("neutral");
  });
});
