import { test, expect } from "vitest";
import { demo } from "./model";
import { approve, audience, type Campaign } from "./marketing";
const day = "2026-03-01";
const campaign: Campaign = {
  id: "test",
  title: "Démo",
  publisher: "Atelier",
  description: "",
  active: true,
  received: 1,
  steps: [
    { action: "Appeler", delay: 0 },
    { action: "Suivre", delay: 3 },
  ],
  inbox: [
    {
      name: "Lina",
      email: "lina@example.org",
      message: "Démo",
      sent: day,
      id: "a",
    },
  ],
};
test("Une seule validation, deux échéances et une conversion par prospect", () => {
  const [s] = demo();
  const saved = approve(s, campaign, "a", day, "Moi", true);
  expect(approve(saved, campaign, "a", day, "Moi", true)).toBe(saved);
  const result = audience(saved, campaign);
  expect(result.tasks.map((x) => x.due)).toEqual([day, "2026-03-04"]);
  for (const id of ["1", "2"])
    saved.rows.push({
      ...s.rows[1],
      id,
      stage: 2,
      wonOn: day,
      link: result.contacts[0].id,
    });
  expect(audience(saved, campaign).converted.size).toBe(1);
});
test("Opposition, doublons et contacts déjà clients", () => {
  const [s] = demo();
  const r = s.rows[0];
  r.email = "LINA@example.org";
  r.blocked = true;
  expect(approve(s, campaign, "a", day, "Moi", true)).toBe(s);
  r.blocked = false;
  s.rows[1].stage = 2;
  s.rows[1].wonOn = day;
  const saved = approve(s, campaign, "a", day, "Moi", false);
  expect(saved.rows.length).toBe(s.rows.length);
  const view = audience(saved, campaign);
  expect(view.contacts[0].name).toBe(r.name);
  expect(view.prospects).toBe(0);
  expect(view.converted.size).toBe(0);
  s.rows.push({ ...r, id: "other" });
  expect(approve(s, campaign, "a", day, "Moi", true)).toBe(s);
});
