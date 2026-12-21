import { expect, test } from "vitest";
import { demo, today, shift } from "./model";
import { runFlows, evaluate, belongs, type Flow } from "./flows";
function fixture() {
  const [s] = demo(),
    d = today(s.zone);
  const f: Flow = {
    name: "Suivi",
    id: "a",
    enabled: true,
    event: "score",
    threshold: 60,
    action: "Rappeler",
    tag: "",
    delay: 2,
    skipOpen: true,
    high: true,
    since: d,
  };
  s.workflows = [f];
  return { s, d, f };
}
test("Aperçu, propriétaire, échéance, opposition et dédoublonnage après clôture", () => {
  const { s, d, f } = fixture();
  s.rows[0].blocked = true;
  const count = evaluate(s, d, [f])[0].matches.length;
  expect(count).toBe(5);
  const saved = runFlows(s, d);
  const tasks = saved.rows.filter((r) => belongs(r, f));
  expect(tasks).toHaveLength(count);
  expect(tasks[0]).toMatchObject({
    link: "c1",
    owner: "Léa Bernard",
    high: true,
    due: shift(d, 2),
  });
  tasks.forEach((t) => (t.done = true));
  expect(runFlows(saved, d)).toBe(saved);
});
test("Inactivité renouvelée uniquement après un nouvel échange", () => {
  const { s, d, f } = fixture();
  f.event = "idle";
  f.threshold = 10;
  f.skipOpen = false;
  const saved = runFlows(s, d);
  expect(runFlows(saved, d)).toBe(saved);
  saved.rows
    .find((r) => r.id === "c1")!
    .history.push({ date: d, type: "Appel", text: "OK" });
  expect(runFlows(saved, shift(d, 9))).toBe(saved);
  expect(runFlows(saved, shift(d, 10)).rows.length).toBe(saved.rows.length + 1);
});
test("Projets, retard, étape et opposition héritée", () => {
  const { s, d, f } = fixture();
  f.event = "stage";
  f.threshold = 1;
  expect(evaluate(s, d, [f])[0].matches.map((x) => x.row.id)).toEqual(["p5"]);
  f.event = "late";
  f.skipOpen = false;
  s.rows[0].blocked = true;
  s.rows[1].due = shift(d, -1);
  expect(runFlows(s, d)).toBe(s);
  s.rows[0].blocked = false;
  expect(runFlows(s, d).rows[0].link).toBe("p0");
});
test("Nouveaux contacts, étiquette, pause, règles concurrentes et plafond", () => {
  const { s, d, f } = fixture();
  f.event = "created";
  f.tag = "VIP";
  expect(runFlows(s, d)).toBe(s);
  s.rows[0].created = d;
  s.rows[0].tag = "vip";
  f.enabled = false;
  expect(runFlows(s, d)).toBe(s);
  f.enabled = true;
  s.workflows!.push({ ...f, id: "b" });
  expect(runFlows(s, d).rows.length).toBe(s.rows.length + 1);
  for (let i = 0; i < 100; i++) s.rows.push({ ...s.rows[0], id: "n" + i });
  expect(runFlows(s, d)).toBe(s);
});
