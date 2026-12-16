import { expect, test } from "vitest";
import { demo, today, summary } from "./model";
test("Une seule pénalité par retard et recalcul après clôture", () => {
  const [s] = demo(),
    d = today(s.zone);
  const r = s.rows.find((r) => r.id === "p0")!;
  r.high = false;
  r.due = undefined;
  s.rows.push({ ...s.rows.find((r) => r.id === "t0")!, id: "autre" });
  const score = () => summary(s, d).ranked.find((x) => x.r === r)?.score;
  expect(score()).toBe(60);
  for (const t of summary(s, d).overdue) t.done = true;
  expect(score()).toBe(20);
  expect(summary(s, d).missing).toContain(r);
});
test("Les clôtures quittent les priorités", () => {
  const [s] = demo();
  s.rows.find((r) => r.id === "p0")!.stage = 2;
  expect(summary(s, today(s.zone)).open).toHaveLength(5);
});
