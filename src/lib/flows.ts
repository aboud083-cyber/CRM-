import { lastTouch, leads } from "./growth";
import { shift, type Space, type Row } from "./model";
import { automate, restricted } from "./pilot";

export const triggers = {
  score: "Score du contact atteint",
  idle: "Contact sans échange",
  created: "Nouveau contact",
  stage: "Étape du projet",
  late: "Projet en retard",
};
export type Flow = {
  id: string;
  name: string;
  enabled: boolean;
  event: keyof typeof triggers;
  threshold: number;
  tag: string;
  action: string;
  delay: number;
  high: boolean;
  skipOpen: boolean;
  since: string;
};
export const maxBatch = 100;
export function validFlow(f: Flow, s: Space) {
  return (
    !!f &&
    typeof f.id === "string" &&
    !!f.id &&
    typeof f.name === "string" &&
    !!f.name.trim() &&
    typeof f.action === "string" &&
    !!f.action.trim() &&
    typeof f.tag === "string" &&
    typeof f.since === "string" &&
    Object.hasOwn(triggers, f.event) &&
    Number.isInteger(f.delay) &&
    f.delay >= 0 &&
    f.delay <= 365 &&
    Number.isInteger(f.threshold) &&
    f.threshold >= (f.event === "idle" ? 1 : 0) &&
    f.threshold <=
      (f.event === "stage"
        ? s.stages.length - 1
        : f.event === "score"
          ? 100
          : 365)
  );
}
export function rules(s: Space) {
  return Array.isArray(s.workflows)
    ? s.workflows.filter((f) => validFlow(f, s))
    : [];
}
export function describe(f: Flow, s: Space) {
  switch (f.event) {
    case "stage":
      return "Projet · " + s.stages[f.threshold];
    case "idle":
      return "Sans échange depuis " + f.threshold + " j";
    case "score":
      return "Score ≥ " + f.threshold + "/100";
    default:
      return triggers[f.event];
  }
}
export function belongs(r: Row, f: Flow) {
  return (
    r.kind === "Tâches" &&
    !!r.trigger?.startsWith(JSON.stringify(["flow", f.id]).slice(0, -1) + ",")
  );
}

// Preview and execution use the same event keys and exclusions.
export function evaluate(s: Space, day: string, flows: Flow[]) {
  const lookup = new Map(s.rows.map((r) => [r.id, r]));
  const used = new Set(s.rows.map((r) => r.trigger));
  const open = new Set(
    s.rows
      .filter((r) => r.kind === "Tâches" && !r.done && !r.archived)
      .map((r) => r.link),
  );
  const scores = flows.some((f) => f.event === "score")
    ? new Map(leads(s, day).map((x) => [x.r.id, x.score]))
    : undefined;
  return flows.map((f) => {
    const matches: { row: Row; key: string }[] = [];
    const cutoff = shift(day, -f.threshold);
    for (const row of s.rows) {
      if (
        row.archived ||
        row.kind !==
          (["late", "stage"].includes(f.event) ? "Dossiers" : "Contacts")
      )
        continue;
      if (
        f.tag.trim() &&
        row.tag?.trim().toLowerCase() !== f.tag.trim().toLowerCase()
      )
        continue;
      if (
        restricted(row, (id) => lookup.get(id || "")) ||
        (f.skipOpen && open.has(row.id))
      )
        continue;
      let occurrence = "";
      switch (f.event) {
        case "created":
          if (!row.created || row.created < f.since) continue;
          break;
        case "score":
          if ((scores?.get(row.id) ?? -1) < f.threshold) continue;
          break;
        case "idle":
          occurrence = lastTouch(row);
          if (!occurrence || occurrence > cutoff) continue;
          break;
        case "late":
          if (
            !row.due ||
            row.due >= day ||
            (row.stage ?? 0) >= s.stages.length - 2
          )
            continue;
          occurrence = row.due;
          break;
        case "stage":
          if ((row.stage ?? 0) !== f.threshold) continue;
          occurrence = String(f.threshold);
          break;
      }
      const key = JSON.stringify(["flow", f.id, row.id, f.event, occurrence]);
      if (!used.has(key)) matches.push({ row, key });
    }
    if (matches.length <= maxBatch)
      for (const m of matches) {
        used.add(m.key);
        open.add(m.row.id);
      }
    return { f, matches };
  });
}
export function runFlows(space: Space, day: string) {
  const s = automate(space, day);
  const active = rules(s).filter((f) => f.enabled);
  if (!active.length) return s;
  const extra: Row[] = [];
  for (const { f, matches } of evaluate(s, day, active)) {
    if (matches.length > maxBatch) continue;
    for (const { row, key } of matches)
      extra.push({
        id: crypto.randomUUID(),
        kind: "Tâches",
        name: f.action.trim() + " · " + row.name,
        link: row.id,
        owner: row.owner,
        trigger: key,
        created: day,
        due: shift(day, f.delay),
        high: f.high,
        history: [
          {
            type: "Automatisation",
            date: day,
            text: f.name + " · " + describe(f, s),
          },
        ],
      });
  }
  return extra.length ? { ...s, rows: [...extra, ...s.rows] } : s;
}
