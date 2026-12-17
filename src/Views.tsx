import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { sales, shift, type Space, type Row } from "./lib/model";
function monthAt(month: string, offset: number) {
  const dt = new Date(month + "-01T00:00:00Z");
  dt.setUTCMonth(dt.getUTCMonth() + offset);
  return dt.toISOString().slice(0, 7);
}
const title = (m: string, short = false) =>
  new Date(m + "-01T00:00:00Z").toLocaleDateString("fr-FR", {
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
    timeZone: "UTC",
  });
function Period({
  month,
  select,
  today,
}: {
  month: string;
  select: (m: string) => void;
  today: string;
}) {
  return (
    <div className="bar period">
      <button
        aria-label="Mois précédent"
        onClick={() => select(monthAt(month, -1))}
      >
        <ChevronLeft />
      </button>
      <h2>{title(month)}</h2>
      <button
        aria-label="Mois suivant"
        onClick={() => select(monthAt(month, 1))}
      >
        <ChevronRight />
      </button>
      <button onClick={() => select(today.slice(0, 7))}>Ce mois</button>
    </div>
  );
}
export function Calendar({
  rows,
  day,
  add,
  show,
  zone,
}: {
  rows: Row[];
  day: string;
  add: (day: string, project?: string) => void;
  show: (r: Row) => void;
  zone: string;
}) {
  const [week, W] = useState(false),
    [meetings, R] = useState(false);
  const [chosen, set] = useState(day),
    month = chosen.slice(0, 7);
  const first = month + "-01",
    start = shift(first, -((new Date(first).getUTCDay() + 6) % 7));
  const projects = new Map(
    rows.filter((r) => r.kind === "Dossiers").map((r) => [r.id, r.name]),
  );
  const [selected, select] = useState<string[]>([]),
    [completed, include] = useState(false);
  const agenda = rows
    .filter(
      (r) =>
        r.due &&
        (completed || !r.done) &&
        (!meetings || r.time) &&
        (!selected.length ||
          selected.includes(
            r.kind === "Dossiers"
              ? r.id
              : projects.has(r.link || "")
                ? r.link!
                : "",
          )),
    )
    .sort((a, b) => (a.time || "z").localeCompare(b.time || "z"));
  const dates = new Map<string, Row[]>();
  for (const r of agenda) {
    const entries = dates.get(r.due!) || [];
    entries.push(r);
    dates.set(r.due!, entries);
  }
  const monday = shift(chosen, -((new Date(chosen).getUTCDay() + 6) % 7));
  const list = agenda
    .filter((r) =>
      week ? r.due! >= monday && r.due! <= shift(monday, 6) : r.due === chosen,
    )
    .sort((a, b) => a.due!.localeCompare(b.due!));
  return (
    <div className="dashboard">
      <section>
        <Period
          month={month}
          today={day}
          select={(m) => set(m === day.slice(0, 7) ? day : m + "-01")}
        />
        <div className="switches">
          <button aria-pressed={!week} onClick={() => W(false)}>
            Mois
          </button>
          <button aria-pressed={week} onClick={() => W(true)}>
            Semaine
          </button>
          <button aria-pressed={meetings} onClick={() => R(!meetings)}>
            RDV uniquement
          </button>
        </div>
        <div className="switches project-filter">
          <button aria-pressed={!selected.length} onClick={() => select([])}>
            Tous les projets
          </button>
          {[...projects, ["", "Sans projet"]].map(([id, name]) => (
            <button
              key={id}
              aria-pressed={selected.includes(id)}
              onClick={() =>
                select(
                  selected.includes(id)
                    ? selected.filter((x) => x !== id)
                    : [...selected, id],
                )
              }
            >
              {name}
            </button>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={completed}
            onChange={(e) => include(e.target.checked)}
          />{" "}
          Inclure les tâches terminées
        </label>
        {week && (
          <div className="bar">
            <button onClick={() => set(shift(chosen, -7))}>← 7 jours</button>
            <button onClick={() => set(day)}>Aujourd’hui</button>
            <button onClick={() => set(shift(chosen, 7))}>7 jours →</button>
          </div>
        )}
        <div className="days">
          {["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"].map((x) => (
            <small key={x}>{x}</small>
          ))}
          {Array.from({ length: week ? 7 : 42 }, (_, i) => {
            const d = shift(week ? monday : start, i);
            const events = dates.get(d) || [];
            return (
              <button
                title={events.map((r) => r.name).join("\n")}
                key={d}
                aria-label={d}
                aria-pressed={d === chosen}
                className={
                  d === day ? "now" : d.startsWith(month) ? "" : "outside"
                }
                onClick={() => set(d)}
              >
                {+d.slice(-2)}
                {events.slice(0, 2).map((r) => (
                  <span className="event-name" key={r.id}>
                    {r.done ? "✓ " : r.kind === "Tâches" ? "• " : "◇ "}
                    {r.name}
                  </span>
                ))}
                {events.length > 2 && <b>+{events.length - 2}</b>}
              </button>
            );
          })}
        </div>
      </section>
      <section>
        <h2>
          {new Date(chosen).toLocaleDateString("fr-FR", {
            dateStyle: "full",
            timeZone: "UTC",
          })}
        </h2>
        <small>
          {week ? "Semaine du " + monday + " · " : ""}
          {zone}
        </small>
        {list.map((r) => (
          <button className="line" key={r.id} onClick={() => show(r)}>
            <em>{r.time || (r.kind === "Dossiers" ? "Projet" : "Tâche")}</em>
            <div className="grow">
              {week && (
                <small>
                  {new Date(r.due!).toLocaleDateString("fr-FR", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })}
                </small>
              )}
              {r.name}
              <small>
                {r.done ? "Terminée · " : ""}
                {projects.has(r.link || "")
                  ? projects.get(r.link!) + " · "
                  : ""}
                {r.owner}{" "}
                {r.time &&
                agenda.some(
                  (x) =>
                    x.id !== r.id &&
                    x.due === r.due &&
                    x.owner === r.owner &&
                    x.time === r.time,
                )
                  ? " · Conflit horaire"
                  : ""}
              </small>
            </div>
          </button>
        ))}
        {!list.length && <p>{week ? "Semaine libre" : "Journée libre"}</p>}
        <button
          className="primary appointment"
          onClick={() =>
            add(
              chosen,
              selected.length === 1 ? selected[0] || undefined : undefined,
            )
          }
        >
          <Plus />
          Nouveau rendez-vous
        </button>
      </section>
    </div>
  );
}
export function Analytics({
  s,
  day,
  save,
  show,
}: {
  s: Space;
  day: string;
  save: (targets: Record<string, number>) => void;
  show: (r: Row) => void;
}) {
  const [m, set] = useState(day.slice(0, 7));
  const { performance, bars, total, unknown, value, target } = sales(s, m);
  const money = (n: number) =>
    n.toLocaleString("fr-FR", { style: "currency", currency: s.currency });
  const months = Array.from({ length: 6 }, (_, i) => monthAt(m, i - 5));
  const max = Math.max(1, ...months.map(total));
  return (
    <>
      <section>
        <Period month={m} select={set} today={day} />
        <div className="bar figures">
          <div>
            <small>Chiffre d’affaires signé</small>
            <h1>{money(value)}</h1>
          </div>
          <form
            key={m}
            onSubmit={(e) => {
              e.preventDefault();
              save({
                ...s.targets,
                [m]: Number(new FormData(e.currentTarget).get("target")),
              });
            }}
          >
            <label>
              Objectif mensuel ({s.currency})
              <input
                name="target"
                type="number"
                step=".01"
                min="0"
                required
                defaultValue={target}
              />
            </label>
            <button className="primary">Enregistrer</button>
          </form>
        </div>
        {target > 0 && (
          <>
            <progress max={target} value={value} />
            <small>
              {Math.round((value / target) * 100)} % de l’objectif ·{" "}
              {money(target)}
            </small>
          </>
        )}
      </section>
      <section>
        <h2>Résultats par responsable</h2>

        {!performance.length && <small>Aucune clôture datée ce mois-ci.</small>}
        {performance.map((a) => (
          <div className="line" key={a.owner}>
            <div className="grow">
              <strong>
                {a.owner || "Non attribué"} · {a.rate} % de réussite
              </strong>
              <small>
                {a.count} gagnés · {a.lost} perdus · Vente moyenne{" "}
                {a.average === null ? "—" : money(a.average)} · Délai moyen de
                signature {a.cycle === null ? "—" : a.cycle + " j"}
              </small>
            </div>
          </div>
        ))}
      </section>
      <div className="dashboard charts">
        <section>
          <h2>Ventes sur six mois</h2>
          <div className="columns">
            {months.map((x) => (
              <button key={x} aria-pressed={x === m} onClick={() => set(x)}>
                <small>{money(total(x))}</small>
                <i style={{ height: 3 + (112 * total(x)) / max }} />
                {title(x, true)}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>Pipeline actuel</h2>
          {bars.map(({ label, value, count }, i) => (
            <div className="stagebar" key={i}>
              <div className="bar">
                <span>
                  {label} · {count}
                </span>
                <strong>{money(value)}</strong>
              </div>
              <progress
                max={Math.max(1, ...bars.map((b) => b.value))}
                value={value}
              />
            </div>
          ))}
        </section>
      </div>
      {!!unknown.length && (
        <section>
          <h2>Ventes sans date · hors calcul mensuel</h2>
          {unknown.map((r) => (
            <button key={r.id} onClick={() => show(r)}>
              {r.name} · Modifier la fiche
            </button>
          ))}
        </section>
      )}
    </>
  );
}
