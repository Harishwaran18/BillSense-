import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LineItemTable } from "@/components/line-item-table";
import type { LineItem } from "@/lib/types";

const items: LineItem[] = [
  {
    index: 0,
    description: "Unlimited Plus Plan",
    quantity: 1,
    unit_price: 85,
    amount: 85,
    kind: "charge",
    recurring: true,
    optional: false,
    benchmark_amount: 40,
    delta: 45,
    status: "savings",
    note: "Better rate",
    finding_ids: ["f1"],
  },
  {
    index: 1,
    description: "Federal excise tax",
    quantity: 1,
    unit_price: 10,
    amount: 10,
    kind: "tax",
    recurring: true,
    optional: false,
    benchmark_amount: 10,
    delta: 0,
    status: "ok",
    note: null,
    finding_ids: [],
  },
];

describe("LineItemTable", () => {
  it("shows billed, benchmark and delta for recovered lines", () => {
    render(<LineItemTable items={items} />);
    expect(screen.getAllByText("Unlimited Plus Plan").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$85.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$40.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Recover").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Looks right").length).toBeGreaterThan(0);
  });
});
