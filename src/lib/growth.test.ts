import { test, expect } from "vitest";
import { leads, report, whatsapp } from "./growth";
import { demo, today, shift } from "./model";
import { automate, notices } from "./pilot";
test("Score, relance unique et opposition", () => {
  const [s] = demo(),
    d = today(s.zone);
  s.idleDays = 10;
  s.rows[0].blocked = true;
  expect(leads(s, d)[0].inactive).toBe(true);
  const result = automate(s, d);
  expect(result.rows.length).toBeGreaterThan(s.rows.length);
  expect(result.rows.some((r) => r.trigger && r.link === "c0")).toBe(false);
  expect(automate(result, d)).toBe(result);
  s.rows[0].history.push({
    type: "Message",
    text: "bonjour",
    date: shift(d, -1),
  });
  expect(leads(s, d).find((x) => x.r.id === "c0")?.inactive).toBe(false);
});
test("Ventes et seuil des opportunités", () => {
  const [s] = demo(),
    d = "2026-03-01";
  const r = s.rows[1];
  s.rows = [
    { ...r, due: d, stage: 0, amount: 300 },
    { ...r, id: "signed", wonOn: d, stage: s.stages.length - 2, amount: 200 },
  ];
  s.bigDeal = 299;
  expect(report(s, "2026-03").signed("2026")).toBe(20000);
  expect(report(s, "2026-03").forecast).toBeGreaterThan(20000);
  expect(
    notices(s, d, "08:00").some((x) => x.label.includes("Opportunité")),
  ).toBe(true);
});
test("WhatsApp encode le texte et exige un indicatif", () => {
  expect(whatsapp("06 00 00 00 00", "Hello")).toBeNull();
  expect(whatsapp("+33 600 000 000", "A & B")).toBe(
    "https://wa.me/33600000000?text=A%20%26%20B",
  );
});
