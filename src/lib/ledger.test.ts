import { test, expect } from "vitest";
import { balance, pay, type Bill } from "./ledger";
import { demo } from "./model";
import { notices } from "./pilot";
const bill: Bill = {
  kind: "Facture",
  number: "FA-01",
  issuer: "Studio",
  client: "Acheteur",
  currency: "EUR",
  date: "2026-03-01",
  expires: "2026-03-10",
  price: 19.99,
  quantity: 3,
  tax: 20,
  terms: "",
  description: "Mission",
};
const day = "2026-03-11";
test("Paiement partiel puis solde exact", () => {
  const partial = pay(bill, day, 50);
  expect(balance(partial, day)).toMatchObject({ left: 2196, late: true });
  expect(balance(pay(partial, day, 21.96), day).status).toBe("Réglée");
  for (const x of [0, -5, 21.97, NaN])
    expect(() => pay(partial, day, x)).toThrow();
  expect(() => pay({ ...bill, kind: "Devis" }, day, 20)).toThrow();
});
test("Relances de la veille au règlement", () => {
  const [s] = demo();
  s.rows[1].bills = [bill];
  const alert = (d: string) =>
    notices(s, d, "10:00").find((x) => x.label.includes("FA-01"));
  expect(alert("2026-03-08")).toBeUndefined();
  expect(alert("2026-03-09")?.late).toBe(false);
  expect(alert(day)?.late).toBe(true);
  s.seenAlerts = [alert(day)!.key];
  expect(alert(day)?.read).toBe(true);
  expect(alert("2026-03-12")?.read).toBe(false);
  s.rows[1].bills = [pay(bill, day, 71.96)];
  expect(alert(day)).toBeUndefined();
});
