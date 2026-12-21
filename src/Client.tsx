import { useState, useMemo } from "react";
import {
  Headphones,
  Plus,
  Clock3,
  CheckCircle2,
  ArrowUpRight,
  TrendingUp,
  LifeBuoy,
} from "lucide-react";
import {
  customer,
  projection,
  statuses,
  statusOf,
  changeStatus,
} from "./lib/client";
import { ledger, money } from "./lib/ledger";
import type { Row, Space } from "./lib/model";
type Props = { s: Space; day: string; show: (r: Row) => void };
export function Customer({
  s,
  root,
  day,
  show,
  financial,
}: { root: Row; financial: boolean } & Props) {
  const [tab, set] = useState(0),
    [limit, more] = useState(10);
  const { projects, actions, events, related } = useMemo(
    () => customer(s, root),
    [s, root],
  );
  const tickets = related.filter((r) => r.ticket && r.kind === "Tâches");
  const labels = ["Actions", "Projets", "Tickets", "Historique"];
  const groups = [actions, projects, tickets];
  const bills = financial
    ? ledger(projects, day).filter((x) => x.b.kind === "Facture")
    : [];
  const entries =
    tab === 3 ? events : groups[tab].map((r) => ({ r, h: undefined }));
  return (
    <section className="customer">
      <div className="bar">
        <h3>Client 360°</h3>
        {bills.length > 0 && (
          <b>
            À encaisser ·{" "}
            {money(
              bills.reduce((n, x) => n + x.left, 0),
              s.currency,
            )}
          </b>
        )}
      </div>
      <div className="switches">
        {labels.map((label, i) => (
          <button
            key={label}
            aria-pressed={tab === i}
            onClick={() => {
              set(i);
              more(10);
            }}
          >
            {label} · {(groups[i] || events).length}
          </button>
        ))}
      </div>
      {!entries.length && <small>Aucun élément</small>}
      {entries.slice(0, limit).map(({ r, h }, i) => (
        <button
          key={i}
          className="cxItem"
          disabled={r === root}
          onClick={() => show(r)}
        >
          <span>
            {r.name}
            <small
              className={
                r.due && r.due < day && !r.done && !h && r.kind === "Tâches"
                  ? "late"
                  : ""
              }
            >
              {h
                ? [h.date, h.type, h.text].join(" · ")
                : [
                    r.ticket
                      ? statusOf(r)
                      : r.kind === "Dossiers"
                        ? s.stages[r.stage ?? 0]
                        : r.owner,
                    r.due,
                    financial && r.amount != null
                      ? money(Math.round(r.amount * 100), s.currency)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </small>
          </span>
          {r !== root && <ArrowUpRight size={16} />}
        </button>
      ))}
      {entries.length > limit && (
        <button onClick={() => more(limit + 20)}>Afficher la suite</button>
      )}
    </section>
  );
}
export function Support({
  s,
  day,
  show,
  add,
  change,
  pending,
  write,
}: {
  add: () => void;
  change: (r: Row, text: string) => void;
  pending: boolean;
  write: boolean;
} & Props) {
  const [filter, F] = useState("Ouverts"),
    [query, Q] = useState(""),
    [owner, O] = useState(""),
    [limit, L] = useState(50);
  const lookup = new Map(s.rows.map((r) => [r.id, r]));
  function path(row: Row) {
    const names: string[] = [];
    let parent = lookup.get(row.link || "");
    while (parent && names.length < 3) {
      names.push(parent.name);
      parent = lookup.get(parent.link || "");
    }
    return names.join(" · ");
  }
  const normalize = (text: string) =>
    text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const phrase = normalize(query.trim());
  const all = s.rows.filter(
    (r) => !r.archived && r.kind === "Tâches" && r.ticket,
  );
  const list = all.filter(
    (r) =>
      (!owner || r.owner === owner) &&
      (!phrase ||
        normalize(
          [r.name, r.owner, r.tag, path(r), statusOf(r)].join(" "),
        ).includes(phrase)),
  );
  const groups: Record<string, Row[]> = {
    Ouverts: list.filter((r) => !r.done),
    "En retard": list.filter((r) => !r.done && r.due && r.due < day),
    Urgents: list.filter((r) => !r.done && r.high),
    Résolus: list.filter((r) => r.done),
  };
  const icons = [Headphones, Clock3, LifeBuoy, CheckCircle2];
  const visible = groups[filter].sort(
    (a, b) =>
      Number(!!b.high) - Number(!!a.high) ||
      (a.due || "z").localeCompare(b.due || "z"),
  );
  return (
    <section className="vault support">
      <div className="flowTop">
        <h2>Service client</h2>
        {write && (
          <button disabled={pending} className="primary" onClick={add}>
            <Plus />
            Nouveau ticket
          </button>
        )}
      </div>
      <div className="tiles">
        {Object.keys(groups).map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={filter === label}
              onClick={() => {
                F(label);
                L(50);
              }}
            >
              <Icon size={18} />
              {label}
              <strong>{groups[label].length}</strong>
            </button>
          );
        })}
      </div>
      <div className="toolbar">
        <input
          placeholder="Ticket, client, étiquette…"
          aria-label="Rechercher un ticket"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Filtrer les tickets par responsable"
          value={owner}
          onChange={(e) => O(e.target.value)}
        >
          <option value="">Tous les responsables</option>
          {[...new Set(all.map((r) => r.owner))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {!visible.length && <p>Aucun ticket dans cette sélection.</p>}
      {visible.slice(0, limit).map((r) => (
        <div className="flowRule" key={r.id}>
          <button onClick={() => show(r)}>
            <span>
              <b>
                {r.high ? "● " : ""}
                {r.name}
              </b>
              <small>
                {[path(r), r.owner, r.tag].filter(Boolean).join(" · ")}
              </small>
            </span>
          </button>
          <time className={!r.done && r.due && r.due < day ? "late" : ""}>
            {r.due}
          </time>
          <select
            aria-label={"Statut · " + r.name}
            disabled={!write || pending}
            value={statusOf(r)}
            onChange={(e) =>
              change(
                changeStatus(r, e.target.value as (typeof statuses)[number]),
                "Ticket · " + e.target.value,
              )
            }
          >
            {statuses.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      ))}
      {visible.length > limit && (
        <button onClick={() => L(limit + 50)}>Afficher plus</button>
      )}
    </section>
  );
}
export function Forecast({
  s,
  month,
  show,
}: {
  s: Space;
  month: string;
  show: (r: Row) => void;
}) {
  const [limit, more] = useState(40),
    [delta, D] = useState(0),
    [owner, O] = useState("");
  const { open, signed, total, potential } = projection(s, month, delta, owner);
  const fmt = (n: number) => money(n, s.currency);
  return (
    <section className="projection">
      <div className="flowTop">
        <h2>
          <TrendingUp /> Simulation · {month}
        </h2>
        <select
          aria-label="Responsable de la prévision"
          value={owner}
          onChange={(e) => O(e.target.value)}
        >
          <option value="">Tous les responsables</option>
          {[
            ...new Set(
              s.rows
                .filter((r) => r.kind === "Dossiers" && !r.archived)
                .map((r) => r.owner),
            ),
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="tiles">
        {[
          ["Signé", signed],
          ["Potentiel ouvert", potential],
          ["Estimation totale", total],
        ].map(([label, n]) => (
          <div className="slip" key={label}>
            {label}
            <strong>{fmt(+n)}</strong>
          </div>
        ))}
      </div>
      <label>
        Variation des probabilités · {delta > 0 ? "+" : ""}
        {delta} points
        <input
          type="range"
          min="-50"
          max="50"
          step="5"
          value={delta}
          onChange={(e) => D(+e.target.value)}
        />
      </label>
      <div className="flowTop">
        <small>Signé + projets ouverts pondérés par étape</small>
        <button onClick={() => D(0)}>Réinitialiser</button>
      </div>
      {!open.length && <p>Aucun projet ouvert avec échéance ce mois-ci.</p>}
      {open.slice(0, limit).map(({ r, value, chance, amount }) => (
        <button key={r.id} className="cxItem" onClick={() => show(r)}>
          <span>
            {r.name}
            <small>
              {s.stages[r.stage ?? 0]} · {fmt(amount)} ×{" "}
              {Math.round(chance * 100)} %
            </small>
            <progress value={chance} max={1} />
          </span>
          <b>{fmt(value)}</b>
        </button>
      ))}
      {open.length > limit && (
        <button onClick={() => more(limit + 40)}>Afficher plus</button>
      )}
    </section>
  );
}
