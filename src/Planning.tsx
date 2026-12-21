import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Clock3, Play, Square } from "lucide-react";
import { shift, type Row } from "./lib/model";
import {
  duration,
  seconds,
  span,
  type Entry,
  groupTasks,
} from "./lib/planning";
import type { Team } from "./Team";
const label = (day: string) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export function Gantt({
  projects,
  rows,
  day,
  show,
}: {
  projects: Row[];
  rows: Row[];
  day: string;
  show: (r: Row) => void;
}) {
  const [first, set] = useState(shift(day, -4)),
    [count, zoom] = useState(14),
    [closed, fold] = useState<string[]>([]),
    [project, select] = useState("");
  const days = Array.from({ length: count }, (_, i) => shift(first, i));
  const grouped = groupTasks(rows);
  const list = projects.filter(
    (r) =>
      !project || r.id === project || !projects.some((x) => x.id === project),
  );
  const lines = list.flatMap((r) => [
    r,
    ...(closed.includes(r.id) ? [] : grouped.get(r.id) || []),
  ]);
  return (
    <div className="planning">
      <div className="switches">
        <button
          aria-label="Période précédente"
          onClick={() => set(shift(first, -count))}
        >
          <ChevronLeft />
        </button>
        <strong>
          {label(first)} – {label(days[count - 1])}
        </strong>
        <button
          aria-label="Période suivante"
          onClick={() => set(shift(first, count))}
        >
          <ChevronRight />
        </button>
        <button onClick={() => set(shift(day, -2))}>Aujourd’hui</button>
        <select
          aria-label="Période du Gantt"
          value={count}
          onChange={(e) => zoom(+e.target.value)}
        >
          {[7, 14, 28].map((x) => (
            <option key={x} value={x}>
              {x} jours
            </option>
          ))}
        </select>
        <select
          aria-label="Projet du Gantt"
          value={project}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Tous les projets</option>
          {projects.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <div className="timeline" tabIndex={0} aria-label="Planning des projets">
        <div style={{ minWidth: 200 + count * 37 }}>
          <div className="trackRow">
            <strong>Projets et tâches</strong>
            <div className="dates">
              {days.map((d) => (
                <span key={d} className={d === day ? "todayCell" : ""}>
                  {new Date(d)
                    .toLocaleDateString("fr-FR", {
                      weekday: "short",
                      timeZone: "UTC",
                    })
                    .slice(0, 2)}
                  <br />
                  {+d.slice(-2)}
                </span>
              ))}
            </div>
          </div>
          {lines.map((r) => {
            const bar = span(r, first, count),
              task = r.kind === "Tâches",
              children = grouped.get(r.id) || [],
              total = seconds(r) + children.reduce((n, t) => n + seconds(t), 0);
            const info = [r.start, r.due]
              .filter(Boolean)
              .map((d) => label(d!))
              .join(" → ");
            return (
              <div className={"trackRow " + (task ? "subtask" : "")} key={r.id}>
                <div className="trackLabel">
                  {!task && !!children.length && (
                    <button
                      aria-label={"Plier ou déplier " + r.name}
                      aria-expanded={!closed.includes(r.id)}
                      onClick={() =>
                        fold(
                          closed.includes(r.id)
                            ? closed.filter((x) => x !== r.id)
                            : [...closed, r.id],
                        )
                      }
                    >
                      {closed.includes(r.id) ? "▸" : "▾"}
                    </button>
                  )}
                  <button title={r.name} onClick={() => show(r)}>
                    {r.name}
                    <small>
                      {task
                        ? r.done
                          ? "Terminée"
                          : r.owner
                        : children.filter((t) => t.done).length +
                          "/" +
                          children.length +
                          " tâches"}
                      {total > 0 && " · " + duration(total)}
                    </small>
                  </button>
                </div>
                <div className="lane">
                  {days.map((d) => (
                    <span key={d} className={d === day ? "todayCell" : ""} />
                  ))}
                  {bar ? (
                    <button
                      className={
                        "periodBar " +
                        (r.done
                          ? "finished"
                          : r.due && r.due < day
                            ? "behind"
                            : "")
                      }
                      style={{
                        left: (bar.left / count) * 100 + "%",
                        width: (bar.width / count) * 100 + "%",
                      }}
                      title={info}
                      aria-label={r.name + " · " + info}
                      onClick={() => show(r)}
                    >
                      {r.done ? "✓" : info}
                    </button>
                  ) : (
                    <button
                      className="jump"
                      onClick={() =>
                        info ? set(shift((r.start || r.due)!, -1)) : show(r)
                      }
                    >
                      {info || "Sans date"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
export function Work({
  row,
  team,
  user,
  storageKey,
  canEdit,
  pending,
  save,
}: {
  row: Row;
  team?: Team;
  user?: string;
  storageKey: string;
  canEdit: boolean;
  pending: boolean;
  save: (e: Entry, after: () => void) => void;
}) {
  const [started, start] = useState(
      () => Number(localStorage.getItem(storageKey)) || 0,
    ),
    [now, tick] = useState(Date.now),
    [text, set] = useState(""),
    [mention, tag] = useState(""),
    [minutes, amount] = useState("");
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [started]);
  const elapsed = Math.max(0, Math.floor((now - started) / 1000));
  function log(n: number, after: () => void) {
    save({ type: "Temps", seconds: n, date: "", text: duration(n) }, after);
  }
  const events = row.history.filter((h) =>
    ["Commentaire", "Temps"].includes(h.type),
  );
  const members =
    team?.members.filter(
      (m) =>
        m.id !== user &&
        (m.role === "manager" ||
          m.role === "admin" ||
          m.role === "reader" ||
          (m.email === row.owner &&
            (m.role !== "developer" || row.kind === "Tâches"))),
    ) || [];
  return (
    <section className="workLog">
      <h3>
        <Clock3 size={16} /> Temps enregistré · {duration(seconds(row))}
      </h3>
      {canEdit && (
        <>
          <div className="switches">
            {started ? (
              <button
                className="primary"
                disabled={pending || !elapsed}
                onClick={() =>
                  log(
                    Math.max(1, Math.floor((Date.now() - started) / 1000)),
                    () => {
                      localStorage.removeItem(storageKey);
                      start(0);
                    },
                  )
                }
              >
                <Square size={15} /> Arrêter · {duration(elapsed)}
              </button>
            ) : (
              <button
                disabled={pending}
                onClick={() => {
                  const time = Date.now();
                  localStorage.setItem(storageKey, String(time));
                  start(time);
                  tick(time);
                }}
              >
                <Play size={15} /> Chronomètre
              </button>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              log(Number(minutes) * 60, () => amount(""));
            }}
          >
            <input
              aria-label="Temps en minutes"
              placeholder="Minutes"
              required
              type="number"
              min="1"
              max="1440"
              value={minutes}
              onChange={(e) => amount(e.target.value)}
            />
            <button disabled={pending}>Ajouter du temps</button>
          </form>
        </>
      )}
      <h3>Discussion</h3>
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim())
              save(
                {
                  type: "Commentaire",
                  date: "",
                  text: text.trim(),
                  mention: mention || undefined,
                  eventId: crypto.randomUUID(),
                },
                () => {
                  set("");
                  tag("");
                },
              );
          }}
        >
          <textarea
            aria-label="Commentaire"
            placeholder="Écrire un commentaire…"
            maxLength={2000}
            required
            value={text}
            onChange={(e) => set(e.target.value)}
          />
          {team && (
            <select
              aria-label="Mentionner"
              value={mention}
              onChange={(e) => tag(e.target.value)}
            >
              <option value="">Sans mention</option>
              <option value="management">@ Responsables</option>
              {members.map((m) => (
                <option value={m.id} key={m.id}>
                  @ {m.email}
                </option>
              ))}
            </select>
          )}
          <button disabled={pending || !text.trim()}>Commenter</button>
        </form>
      )}
      {events.map((h, i) => (
        <p key={i}>
          <small>
            {h.actor} · {h.date} {h.type === "Temps" ? "· Temps" : ""}
          </small>
          {h.mention && (
            <b>
              @
              {h.mention === "management"
                ? "Responsables"
                : h.mention === user
                  ? "Moi"
                  : team?.members.find((m) => m.id === h.mention)?.email ||
                    "Membre"}{" "}
            </b>
          )}
          {h.text}
        </p>
      ))}
    </section>
  );
}
