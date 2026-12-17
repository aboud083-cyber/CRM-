import { amounts, type DocumentData } from "./billing";
import type { Row } from "./model";
export type Bill = DocumentData & {
  source?: string;
  payments?: { day: string; cents: number }[];
};
export function balance(b: Bill, day: string) {
  const gross = Math.round(amounts(b).gross * 100);
  const paid = (b.payments ?? []).reduce((n, p) => n + p.cents, 0);
  const left = gross - paid;
  const late = b.kind === "Facture" && left > 0 && b.expires < day;
  return {
    gross,
    paid,
    left,
    late,
    status:
      b.kind === "Devis"
        ? "Devis"
        : !left
          ? "Réglée"
          : late
            ? "En retard"
            : paid
              ? "Partielle"
              : "À régler",
  };
}
export function pay(b: Bill, day: string, value: number): Bill {
  const cents = Math.round(value * 100);
  if (
    b.kind !== "Facture" ||
    day < b.date ||
    !Number.isSafeInteger(cents) ||
    cents <= 0 ||
    cents > balance(b, day).left
  )
    throw Error("Versement invalide");
  return { ...b, payments: [...(b.payments ?? []), { day, cents }] };
}
export function ledger(rows: Row[], day: string) {
  return rows
    .flatMap((r) => (r.bills ?? []).map((b) => ({ r, b, ...balance(b, day) })))
    .sort((a, b) => a.b.expires.localeCompare(b.b.expires));
}
export const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString("fr-FR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
