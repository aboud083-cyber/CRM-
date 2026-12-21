import { shift, type Space, type Row } from "./model";
export const stages = ["Froid", "Tiède", "Chaud"] as const;
export function lastTouch(r: Row) {
  return (
    r.history
      .filter((h) =>
        [
          "Message",
          "Appel",
          "Rendez-vous",
          "E-mail envoyé",
          "WhatsApp",
        ].includes(h.type),
      )
      .map((h) => h.date.slice(0, 10))
      .sort()
      .pop() || r.created
  );
}
export function leads(s: Space, d: string) {
  const cutoff = shift(d, -(s.idleDays || 30)),
    recent = shift(d, -7);
  const deals = new Map<string, number>();
  for (const x of s.rows)
    if (
      !x.archived &&
      x.kind === "Dossiers" &&
      x.link &&
      (x.stage ?? 0) < s.stages.length - 2
    )
      deals.set(x.link, 1 + (deals.get(x.link) || 0));
  return s.rows
    .filter((r) => !r.archived && r.kind === "Contacts")
    .map((r) => {
      const last = lastTouch(r),
        inactive = last <= cutoff,
        count = deals.get(r.id) || 0;
      const score =
        (r.email ? 10 : 0) +
        (r.phone ? 10 : 0) +
        (count ? 35 : 0) +
        (r.high ? 15 : 0) +
        (last >= recent ? 30 : inactive ? 0 : 15);
      return {
        r,
        last,
        inactive,
        count,
        score,
        heat: r.heat || stages[score >= 65 ? 2 : score >= 35 ? 1 : 0],
      };
    })
    .sort((a, b) => b.score - a.score);
}
export function report(s: Space, m: string) {
  const deals = s.rows.filter((r) => !r.archived && r.kind === "Dossiers");
  const wins = deals.filter((r) => r.stage === s.stages.length - 2 && r.wonOn);
  const sum = (list: Row[]) =>
    list.reduce((v, r) => v + Math.round((r.amount || 0) * 100), 0);
  const signed = (prefix: string) =>
    sum(wins.filter((r) => r.wonOn!.startsWith(prefix)));
  const owners = [
    ...new Set([
      ...s.rows.map((r) => r.owner),
      ...Object.keys(s.goals?.[m] || {}),
    ]),
  ]
    .map((owner) => ({
      owner,
      value: sum(
        wins.filter((r) => r.owner === owner && r.wonOn!.startsWith(m)),
      ),
      goal: s.goals?.[m]?.[owner] || 0,
    }))
    .sort((a, b) => b.value - a.value);
  const pipeline = deals.filter(
    (r) => (r.stage ?? 0) < s.stages.length - 2 && r.due?.startsWith(m),
  );
  const forecast =
    signed(m) +
    pipeline.reduce(
      (v, r) =>
        v +
        Math.round(
          ((r.amount || 0) * 100 * ((r.stage ?? 0) + 1)) /
            (s.stages.length - 1),
        ),
      0,
    );
  return { signed, owners, forecast };
}
export function whatsapp(phone: string, text: string) {
  const digits = phone.replace(/[\s().-]/g, "").replace(/^(\+|00)/, "");
  return /^[1-9]\d{7,14}$/.test(digits)
    ? "https://wa.me/" + digits + "?text=" + encodeURIComponent(text)
    : null;
}
