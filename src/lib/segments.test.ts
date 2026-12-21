import { expect, test } from "vitest";
import { demo, today } from "./model";
import { contactIndex, segmentRows } from "./segments";
test("Une opposition directe ou héritée et une tâche ouverte empêchent la relance", () => {
  const [s] = demo();
  const contacts = s.rows.filter((r) => r.kind === "Contacts");
  contacts[0].blocked = true;
  contacts[1].link = "org";
  s.rows.push({ ...contacts[0], id: "org", kind: "Organisations" });
  s.rows.push({
    ...contacts[2],
    id: "task",
    kind: "Tâches",
    link: contacts[2].id,
  });
  contacts[3].archived = true;
  contacts[4].heat = "Chaud";
  const ix = contactIndex(
    s,
    today(s.zone),
    new Map(s.rows.map((r) => [r.id, r])),
  );
  expect(segmentRows(contacts, ix, "free", "")).toEqual(contacts.slice(4));
  expect(segmentRows(contacts, ix, "blocked", "")).toEqual(
    contacts.slice(0, 2),
  );
  expect(segmentRows(contacts, ix, "hot", "")).toContain(contacts[4]);
});
