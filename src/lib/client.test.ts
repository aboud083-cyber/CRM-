import { test, expect } from "vitest";
import { customer, changeStatus, statusOf, projection } from "./client";
import { demo } from "./model";
test("Organisation, contact, projet, tâche et historique sans doublons", () => {
  const [s] = demo();
  const org = { ...s.rows[0], id: "org", kind: "Organisations" as const };
  s.rows[0].link = org.id;
  s.rows[2].history = [{ text: "Suivi", date: "2026-03-01", type: "Note" }];
  s.rows.push(org);
  const view = customer(s, org);
  expect(view.related.map((r) => r.id)).toEqual(["org", "c0", "p0", "t0"]);
  expect(view.actions[0].id).toBe("t0");
  expect(view.events[0].h.text).toBe("Suivi");
  s.rows[1].archived = true;
  expect(customer(s, org).actions.length).toBe(0);
});
test("Ticket résolu, rouvert puis repris", () => {
  const ticket = changeStatus(demo()[0].rows[2], "En attente");
  const closed = changeStatus(ticket, "Résolu");
  expect(statusOf(closed)).toBe("Résolu");
  expect(statusOf({ ...closed, done: false })).toBe("En attente");
  expect(changeStatus(closed, "En cours").done).toBe(false);
});
test("Simulation en centimes plafonnée avec filtres du mois, responsable et archives", () => {
  const [s] = demo();
  const p = { ...s.rows[1], due: "2026-12-10", stage: 0, amount: 300 };
  s.rows = [
    p,
    { ...p, stage: 2, amount: 55.25, wonOn: p.due },
    { ...p, archived: true },
    { ...p, owner: "Autre", stage: 1 },
    { ...p, due: "2027-01-01" },
  ];
  expect(projection(s, "2026-12").total).toBe(35525);
  expect(projection(s, "2026-12", -50, p.owner).total).toBe(5525);
  expect(projection(s, "2026-12", 50, "Autre").total).toBe(30000);
});
