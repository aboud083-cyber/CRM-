import { leads } from "./growth";
import { restricted } from "./pilot";
import type { Space, Row } from "./model";

export function contactIndex(s: Space, day: string, lookup: Map<string, Row>) {
  const planned = new Set(
    s.rows
      .filter((r) => r.kind === "Tâches" && !r.archived && !r.done)
      .map((r) => r.link),
  );
  return new Map(
    leads(s, day).map((x) => {
      const blocked = restricted(x.r, (id) => lookup.get(id || ""));
      const scheduled = planned.has(x.r.id);
      return [
        x.r.id,
        { ...x, blocked, scheduled, eligible: !blocked && !scheduled },
      ];
    }),
  );
}
export function segmentRows(
  rows: Row[],
  index: ReturnType<typeof contactIndex>,
  segment: string,
  sort: string,
) {
  const list = rows.filter((r) => {
    const x = index.get(r.id);
    return (
      x &&
      (segment === "hot"
        ? x.heat === "Chaud" && !x.blocked
        : segment === "idle"
          ? x.inactive && !x.blocked
          : segment === "free"
            ? x.eligible
            : segment === "blocked"
              ? x.blocked
              : true)
    );
  });
  if (sort === "score")
    list.sort((a, b) => index.get(b.id)!.score - index.get(a.id)!.score);
  if (sort === "last")
    list.sort((a, b) =>
      index.get(a.id)!.last.localeCompare(index.get(b.id)!.last),
    );
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return list;
}
