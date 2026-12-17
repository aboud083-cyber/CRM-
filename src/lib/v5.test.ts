import { test, expect } from "vitest";
import { demo, sales } from "./model";
import { amounts } from "./billing";
test("Clôtures du mois avec dates connues", () => {
  const [s] = demo();
  const deal = {
    ...s.rows.find((r) => r.kind === "Dossiers")!,
    created: "2026-03-01",
    stage: s.stages.length - 2,
    amount: 180,
  };
  const lost = { ...deal, stage: deal.stage + 1 };
  s.rows = [
    { ...deal, wonOn: "2026-03-11" },
    lost,
    { ...lost, lostOn: "2026-03-18" },
    { ...deal, wonOn: "2026-02-10" },
  ];
  expect(sales(s, "2026-03").performance).toEqual([
    { owner: deal.owner, count: 1, lost: 1, rate: 50, cycle: 10, average: 180 },
  ]);
});
test("TVA au centime", () => {
  expect(amounts({ price: 19.99, quantity: 3, tax: 20 })).toEqual({
    net: 59.97,
    tax: 11.99,
    gross: 71.96,
  });
});
