import type { Row, Space } from "./model";
export const statuses = [
  "Nouveau",
  "En cours",
  "En attente",
  "Résolu",
] as const;
export const statusOf = (r: Row) =>
  r.done ? "Résolu" : statuses.find((x) => x === r.ticket) || "Nouveau";
export function changeStatus(r: Row, status: (typeof statuses)[number]): Row {
  return status === "Résolu"
    ? { ...r, done: true }
    : { ...r, done: false, ticket: status };
}
export function customer(s: Space, root: Row) {
  const children = new Map<string, Row[]>();
  for (const r of s.rows)
    if (r.link && !r.archived) {
      const bucket = children.get(r.link) ?? [];
      bucket.push(r);
      children.set(r.link, bucket);
    }
  const related = [root],
    seen = new Set([root.id]);
  for (const parent of related)
    for (const child of children.get(parent.id) || []) {
      if (!seen.has(child.id)) {
        related.push(child);
        seen.add(child.id);
      }
    }
  const projects = related.filter((r) => r.kind === "Dossiers");
  const actions = related
    .filter((r) => r.kind === "Tâches" && !r.done)
    .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  const events = related
    .flatMap((r) => r.history.map((h) => ({ r, h })))
    .sort((a, b) => b.h.date.localeCompare(a.h.date));
  return { projects, actions, events, related };
}
export function projection(s: Space, m: string, delta = 0, owner = "") {
  const projects = s.rows.filter(
    (r) =>
      r.kind === "Dossiers" && !r.archived && (!owner || r.owner === owner),
  );
  const won = s.stages.length - 2;
  const signed = projects
    .filter((r) => r.stage === won && r.wonOn?.startsWith(m))
    .reduce((sum, r) => sum + Math.round((r.amount || 0) * 100), 0);
  const open = projects
    .filter((r) => (r.stage ?? 0) < won && r.due?.startsWith(m))
    .map((r) => {
      const chance = Math.max(
        0,
        Math.min(1, ((r.stage ?? 0) + 1) / (won + 1) + delta / 100),
      );
      const amount = Math.round((r.amount || 0) * 100);
      return { r, amount, chance, value: Math.round(amount * chance) };
    })
    .sort((a, b) => b.value - a.value);
  const total = signed + open.reduce((n, x) => n + x.value, 0);
  const potential = open.reduce((n, x) => n + x.amount, 0);
  return { signed, open, total, potential };
}
