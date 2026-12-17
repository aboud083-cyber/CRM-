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
import { matchOrganizations, sales } from "./model";
test("Ignore les homonymes et préserve les liens existants", () => {
  const [s] = demo();
  const contact = { ...s.rows[0], tag: "Éclat" };
  const org = {
    ...contact,
    kind: "Organisations" as const,
    id: "o1",
    name: "ÉCLAT",
  };
  expect(
    matchOrganizations([contact, org, { ...org, id: "o2" }], "2026-03-01")
      .count,
  ).toBe(0);
  expect(
    matchOrganizations([{ ...contact, link: "manual" }, org], "2026-03-01")
      .linked[0].link,
  ).toBe("manual");
});
test("Ventes datées, hors archives et réouvertures", () => {
  const [s] = demo();
  const win = { ...s.rows[1], stage: 2, wonOn: "2026-02-01" };
  s.rows = [
    win,
    { ...win, archived: true },
    { ...win, stage: 0 },
    { ...win, wonOn: undefined },
  ];
  const report = sales(s, "2026-02");
  expect(report.value).toBe(1500);
  expect(report.unknown).toHaveLength(1);
  expect(report.total("2026-01")).toBe(0);
});
