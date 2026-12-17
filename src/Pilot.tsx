import { useState } from "react";
import { ArrowRight, Sparkles, ChevronRight, Bell } from "lucide-react";
import { answer, notices, restricted } from "./lib/pilot";
import { summary, type Row, type Space } from "./lib/model";
const suggestions = [
  "Qui rappeler aujourd’hui ?",
  "Quels dossiers sont prioritaires ?",
  "Quels rendez-vous ?",
  "Dossiers sans suite",
  "Combien signer ce mois-ci ?",
];
type Props = { s: Space; day: string; show: (r: Row) => void };
export function Pilot({ s, day, show }: Props) {
  const [question, set] = useState(suggestions[0]),
    [input, type] = useState("");
  const { list, title } = answer(s, day, question);
  const scores = new Map(summary(s, day).ranked.map((x) => [x.r.id, x]));
  const map = new Map(s.rows.map((r) => [r.id, r]));
  const by = (id?: string) => (id ? map.get(id) : undefined);
  return (
    <div className="dashboard pilot">
      <section>
        <div className="bar">
          <h2>
            <Sparkles /> sawda CRM V8
          </h2>
          <em>Assistant local</em>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) {
              set(input.trim());
              type("");
            }
          }}
        >
          <input
            aria-label="Question"
            value={input}
            onChange={(e) => type(e.target.value)}
            placeholder="Question ou nom d’une fiche…"
          />
          <button className="primary" aria-label="Demander">
            <ArrowRight />
          </button>
        </form>
        <h3>{question}</h3>
        <p role="status">{title}</p>
        {!list.length && <small>Aucun résultat dans cet espace.</small>}
        {list.map((r) => {
          const score = scores.get(r.id),
            parent = by(r.link);
          return (
            <button className="line" key={r.id} onClick={() => show(r)}>
              <div className="grow">
                <strong>{r.name}</strong>
                <small>
                  {[
                    parent?.name,
                    by(parent?.link)?.name,
                    r.due,
                    r.time,
                    r.owner,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                {score && (
                  <small>
                    {score.score}/100 ·{" "}
                    {score.reasons.join(" · ") || "Priorité faible"}
                  </small>
                )}
                {restricted(r, by) && (
                  <em className="late">Revue interne uniquement</em>
                )}
              </div>
              <ChevronRight />
            </button>
          );
        })}
      </section>
      <section>
        <h2>Questions rapides</h2>
        {suggestions.map((q) => (
          <button key={q} className="line" onClick={() => set(q)}>
            {q}
            <ArrowRight />
          </button>
        ))}
        <p>
          Réponses calculées dans cet espace par mots-clés. Aucun envoi externe.
        </p>
      </section>
    </div>
  );
}
export function Inbox({
  alerts,
  mark,
  show,
  pending,
}: {
  alerts: ReturnType<typeof notices>;
  mark: (keys: string[]) => void;
  show: Props["show"];
  pending: boolean;
}) {
  const unread = alerts.filter((a) => !a.read);
  return (
    <section>
      <div className="bar">
        <h2>
          <Bell /> {unread.length} non lues
        </h2>
        <button
          disabled={pending || !unread.length}
          onClick={() => mark(alerts.map((a) => a.key))}
        >
          Tout marquer comme lu
        </button>
      </div>
      {!alerts.length && (
        <p>Aucune échéance en retard, aujourd’hui ou demain.</p>
      )}
      {alerts.map(({ r, label, key, late, read }) => (
        <div key={key} className="line">
          <em className={late ? "late" : ""}>{label}</em>
          <button className="grow" onClick={() => show(r)}>
            {r.name}
            <small>
              {[r.kind, r.due, r.time, r.owner].filter(Boolean).join(" · ")}
            </small>
          </button>
          {read ? (
            <small>Lu</small>
          ) : (
            <button
              disabled={pending}
              onClick={() =>
                mark(
                  alerts
                    .filter((a) => a.read || a.key === key)
                    .map((a) => a.key),
                )
              }
            >
              Marquer lu
            </button>
          )}
        </div>
      ))}
    </section>
  );
}

export function Brief({
  tasks,
  r,
  blocked,
  day,
  save,
  plan,
  pending,
}: {
  tasks: Row[];
  r: Row;
  blocked: boolean;
  day: string;
  save: (text: string) => void;
  plan: (title: string) => void;
  pending: boolean;
}) {
  const next = tasks.find((t) => t.due);
  const interactions = r.history
    .filter((h) => ["Appel", "Message", "Rendez-vous", "Note"].includes(h.type))
    .slice(0, 10);
  const [draft, set] = useState("");
  const saved = r.history.some(
    (h) => h.type === "Brouillon" && h.text === draft.trim(),
  );
  return (
    <details className="brief">
      <summary>✦ Synthèse et prochaine action</summary>
      <p>
        {tasks.length} tâche(s) ouverte(s) ·{" "}
        {next
          ? "Prochaine échéance le " + next.due + " — " + next.name
          : "Aucune action datée"}
      </p>
      {interactions.length ? (
        <>
          <p>
            Dernière entrée le {interactions[0].date} · {interactions[0].type}
          </p>
          {interactions.map((h, i) => (
            <p key={i}>
              <small>
                #{r.id.slice(0, 8)} · {h.date} · {h.type}
              </small>
              {h.text}
            </p>
          ))}
        </>
      ) : (
        <p>
          Quel était le dernier échange ? Ajoute une note dans l’historique.
        </p>
      )}
      <button
        type="button"
        onClick={() =>
          plan(
            (blocked
              ? "Revue interne"
              : r.due && r.due < day
                ? "Vérifier le retard"
                : "Faire le point") +
              " · " +
              r.name,
          )
        }
      >
        Préparer une tâche
      </button>
      {!blocked &&
        (!draft ? (
          <button
            onClick={() =>
              set(
                (r.kind === "Contacts"
                  ? "Bonjour " + r.name + ","
                  : "Bonjour,") +
                  "\n\n" +
                  (r.kind === "Dossiers"
                    ? "Je reviens vers vous au sujet de « " + r.name + " ». "
                    : "") +
                  "Souhaitez-vous faire le point sur la suite ?\n\nBien cordialement",
              )
            }
          >
            Préparer un brouillon
          </button>
        ) : (
          <>
            <textarea
              aria-label="Brouillon"
              rows={6}
              value={draft}
              onChange={(e) => set(e.target.value)}
            />
            <button
              className="primary"
              disabled={pending || saved || !draft.trim()}
              onClick={() => save(draft.trim())}
            >
              {saved ? "Déjà enregistré" : "Enregistrer sans envoyer"}
            </button>
          </>
        ))}
    </details>
  );
}
