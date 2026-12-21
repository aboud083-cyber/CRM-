import { shift, type Row } from "./model";
export type Entry = Row["history"][number];
export function seconds(row: Row) {
  return row.history.reduce(
    (total, h) =>
      total +
      (h.type === "Temps" && Number.isSafeInteger(h.seconds) && h.seconds! > 0
        ? h.seconds!
        : 0),
    0,
  );
}
export function duration(s: number) {
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export function span(row: Row, first: string, count: number) {
  const from = row.start || row.due,
    to = row.due || row.start;
  if (!from || !to) return null;
  const last = shift(first, count - 1);
  if (from > last || to < first || from > to) return null;
  const index = (d: string) =>
    Math.round((Date.parse(d) - Date.parse(first)) / 86400000);
  const left = Math.max(0, index(from)),
    right = Math.min(count - 1, index(to));
  return Number.isFinite(left + right)
    ? { left, width: right - left + 1 }
    : null;
}
export function groupTasks(rows: Row[]) {
  const map = new Map<string, Row[]>();
  for (const task of rows)
    if (task.kind === "Tâches" && task.link && !task.archived) {
      const list = map.get(task.link) || [];
      list.push(task);
      map.set(task.link, list);
    }
  return map;
}
