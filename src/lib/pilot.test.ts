import { expect, test } from "vitest";
import { answer, automate, notices, restricted } from "./pilot";
import { demo, today, shift } from "./model";
test("Une seule relance par échéance même après clôture ou archivage de la tâche", () => {
  const [s] = demo(),
    day = today(s.zone);
  const r = s.rows[1];
  r.due = shift(day, -1);
  expect(automate(s, day)).toBe(s);
  s.overdueRule = true;
  const next = automate(s, day);
  expect(next.rows.length).toBe(s.rows.length + 1);
  next.rows[0].done = true;
  next.rows[0].archived = true;
  expect(automate(next, day)).toBe(next);
  r.due = shift(day, -2);
  expect(automate(next, day).rows.length).toBe(next.rows.length + 1);
  r.stage = 2;
  expect(automate(s, day)).toBe(s);
});
test("Opposition héritée du contact", () => {
  const [s] = demo(),
    day = today(s.zone);
  s.overdueRule = true;
  s.rows[0].blocked = true;
  s.rows[1].due = shift(day, -1);
  const t = automate(s, day).rows[0];
  expect(t.name).toMatch(/^Revue interne/);
  expect(restricted(t, (id) => s.rows.find((r) => r.id === id))).toBe(true);
});
test("Un rendez-vous lu devient une nouvelle alerte après son heure, puis disparaît", () => {
  const [s] = demo(),
    day = today(s.zone);
  const t = s.rows[2];
  t.time = "14:00";
  t.due = day;
  const notice = (clock: string) =>
    notices(s, day, clock).find((a) => a.r === t);
  s.seenAlerts = [notice("13:59")!.key];
  expect(notice("14:00")?.read).toBe(true);
  expect(notice("14:01")).toMatchObject({ late: true, read: false });
  t.done = true;
  expect(notice("14:02")).toBeUndefined();
});
test("Les réponses restent dans l’espace actif", () => {
  const [s, other] = demo(),
    day = today(s.zone);
  expect(answer(s, day, "Qui rappeler aujourd’hui ?").list).toHaveLength(5);
  expect(answer(s, day, "Quels dossiers sont prioritaires ?").list[0].id).toBe(
    "p0",
  );
  expect(answer(other, day, "Camille Laurent").list).toHaveLength(0);
});
