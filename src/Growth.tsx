import { useState } from "react";
import { leads, report, stages, whatsapp } from "./lib/growth";
import { money } from "./lib/ledger";
import type { Row, Space } from "./lib/model";
import { restricted } from "./lib/pilot";
type Props = { s: Space; day: string; show: (r: Row) => void };
export function Prospects({ s, day, show }: Props) {
  const [pick, P] = useState("Tous"),
    [q, Q] = useState("");
  const list = leads(s, day),
    by = new Map(s.rows.map((r) => [r.id, r]));
  const filtered = (t: string) =>
    list.filter(
      (x) => t === "Tous" || (t === "Inactifs" ? x.inactive : x.heat === t),
    );
  return (
    <section className="vault">
      <div className="bar">
        <h2>Portefeuille de prospects</h2>
        <input
          placeholder="Nom ou responsable…"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
      </div>
      <div className="tiles temperatures">
        {["Tous", ...stages, "Inactifs"].map((t) => (
          <button key={t} aria-pressed={pick === t} onClick={() => P(t)}>
            {t}
            <strong>{filtered(t).length}</strong>
          </button>
        ))}
      </div>
      <small>
        Score sur 100 · Coordonnées 20, dossier ouvert 35, priorité 15, récence
        30. Inactifs après {s.idleDays || 30} jours sans échange, à partir de la
        création par défaut.
      </small>
      {filtered(pick)
        .filter(({ r }) =>
          (r.name + " " + r.owner).toLowerCase().includes(q.toLowerCase()),
        )
        .map(({ r, heat, score, last, count }) => (
          <button key={r.id} className="line" onClick={() => show(r)}>
            <div className="grow">
              <strong>{r.name}</strong>
              <small>
                {r.owner} · {last} · {count} dossier(s) ouvert(s)
              </small>
            </div>
            <em>
              {restricted(r, (id) => by.get(id || "")) ? "Opposition" : heat}
            </em>
            <progress max={100} value={score} />
            {score}
          </button>
        ))}
      <p>Ouvre un contact pour ajuster sa qualification.</p>
    </section>
  );
}
export function Reach({
  recipient,
  r,
  save,
  blocked,
}: {
  recipient?: Row;
  r: Row;
  save: (r: Row, text: string) => void;
  blocked: boolean;
}) {
  const [template, T] = useState(0),
    [phone, P] = useState(recipient?.phone || "");
  const messages = [
    "Je reviens vers vous au sujet de notre dernier échange. Êtes-vous disponible cette semaine ?",
    "Avez-vous pu consulter notre devis ? Je reste disponible pour vos questions.",
    "Je souhaite confirmer notre prochain rendez-vous. Quel créneau vous conviendrait ?",
  ].map((x) => "Bonjour" + (recipient ? " " + recipient.name : "") + ", " + x);
  const [text, M] = useState(messages[0]);
  const link = whatsapp(phone, text);
  return (
    <>
      {r.kind === "Contacts" && (
        <label>
          Qualification
          <select
            value={r.heat || ""}
            onChange={(e) =>
              save(
                { ...r, heat: (e.target.value || undefined) as Row["heat"] },
                "Qualification · " + (e.target.value || "Automatique"),
              )
            }
          >
            <option value="">Automatique</option>
            {stages.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      )}
      {!blocked && !recipient?.archived && (
        <details className="brief">
          <summary>WhatsApp</summary>
          <label>
            Numéro avec indicatif international
            <input
              value={phone}
              placeholder="+33…"
              onChange={(e) => P(e.target.value)}
            />
          </label>
          <select
            aria-label="Modèle WhatsApp"
            value={template}
            onChange={(e) => {
              T(+e.target.value);
              M(messages[+e.target.value]);
            }}
          >
            {["Reprise de contact", "Suivi de devis", "Rendez-vous"].map(
              (t, i) => (
                <option key={t} value={i}>
                  {t}
                </option>
              ),
            )}
          </select>
          <textarea
            aria-label="Texte WhatsApp"
            value={text}
            onChange={(e) => M(e.target.value)}
          />
          {link && text.trim() ? (
            <a className="primary" href={link} target="_blank" rel="noreferrer">
              Ouvrir WhatsApp
            </a>
          ) : (
            <small>Vérifie le téléphone et le texte.</small>
          )}
          <small>
            Envoi manuel dans WhatsApp. Après envoi, consigne le message dans la
            fiche.
          </small>
        </details>
      )}
    </>
  );
}
export function Intelligence({
  s,
  day,
  admin,
  save,
}: {
  s: Space;
  day: string;
  admin: boolean;
  save: (s: Space) => void;
}) {
  const [m, M] = useState(day.slice(0, 7)),
    { signed, owners, forecast } = report(s, m),
    year = m.slice(0, 4),
    prev = String(+year - 1);
  const months = Array.from(
    { length: 12 },
    (_, i) => "-" + String(i + 1).padStart(2, "0"),
  );
  const fmt = (n: number) => money(n, s.currency);
  const max = Math.max(
    1,
    ...months.flatMap((x) => [signed(year + x), signed(prev + x)]),
  );
  return (
    <>
      <section className="vault">
        <div className="bar">
          <h2>Ventes signées</h2>
          <input
            aria-label="Période de pilotage"
            type="month"
            value={m}
            onChange={(e) => {
              if (/^\d{4}-\d{2}$/.test(e.target.value)) M(e.target.value);
            }}
          />
        </div>
        <div className="cash">
          <div>
            <small>{year} · CUMUL</small>
            <h1>{fmt(signed(year))}</h1>
          </div>
          <div>
            <small>{prev} · CUMUL</small>
            <h2>{fmt(signed(prev))}</h2>
          </div>
        </div>
        <div className="histogram">
          {months.map((x, i) => (
            <button
              key={x}
              aria-pressed={m === year + x}
              title={fmt(signed(year + x)) + " / " + fmt(signed(prev + x))}
              onClick={() => M(year + x)}
            >
              <span>
                <i
                  style={{
                    height: Math.max(2, (signed(prev + x) * 100) / max) + "%",
                  }}
                />
                <i
                  style={{
                    height: Math.max(2, (signed(year + x) * 100) / max) + "%",
                  }}
                />
              </span>
              {"JFMAMJJASOND"[i]}
            </button>
          ))}
        </div>
        <small>
          Gris · {prev} / Couleur · {year}. Sélectionne un mois pour explorer
          les résultats hors archives.
        </small>
        <div className="tiles">
          {[
            [m, signed(m)],
            [prev + m.slice(4), signed(prev + m.slice(4))],
            ["Prévision du mois", forecast],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <h2>{fmt(+v)}</h2>
            </div>
          ))}
        </div>
        <small>
          Prévision indicative = signé + dossiers ouverts à échéance ce mois,
          pondérés par leur position dans le pipeline (rang de l’étape divisé
          par le nombre d’étapes hors perte).
        </small>
      </section>
      <section>
        <h2>Classement · {m}</h2>
        {owners.map(({ owner, value, goal }, i) => (
          <div className="line" key={owner}>
            <div className="grow">
              {i + 1} · {owner}
              <small>
                {fmt(value)}{" "}
                {goal > 0 &&
                  " · " +
                    Math.round(value / goal) +
                    " % de " +
                    fmt(Math.round(goal * 100))}
              </small>
            </div>
            {admin && (
              <form
                key={m + goal}
                onSubmit={(e) => {
                  e.preventDefault();
                  save({
                    ...s,
                    goals: {
                      ...s.goals,
                      [m]: {
                        ...s.goals?.[m],
                        [owner]: Number(
                          new FormData(e.currentTarget).get("goal"),
                        ),
                      },
                    },
                  });
                }}
              >
                <label>
                  Objectif · {s.currency}
                  <input
                    name="goal"
                    required
                    type="number"
                    step=".01"
                    min="0"
                    defaultValue={goal}
                  />
                </label>
                <button>Valider</button>
              </form>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
export function Activity({ s, day, show, admin }: Props & { admin: boolean }) {
  const [trash, T] = useState(false),
    [q, Q] = useState("");
  const match = (v: string) => v.toLowerCase().includes(q.toLowerCase());
  const events = s.rows
    .flatMap((r) => r.history.map((h) => ({ r, h })))
    .filter(({ r, h }) => match([r.name, h.type, h.text, h.actor].join(" ")))
    .sort((a, b) => b.h.date.localeCompare(a.h.date));
  return (
    <section>
      <div className="bar">
        <h2>{trash ? "Corbeille" : "Journal des fiches"}</h2>
        <button onClick={() => T(!trash)}>
          {trash ? "Journal" : "Corbeille"}
        </button>
        {admin && (
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(s, null, 2)], {
                  type: "application/json",
                }),
              );
              a.download = "sawda-CRM-" + day + ".json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 30000);
            }}
          >
            Sauvegarder en JSON
          </button>
        )}
      </div>
      <input
        placeholder="Rechercher dans le journal…"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      {trash ? (
        <>
          <p>Ouvre une fiche archivée et utilise Restaurer.</p>
          {s.rows
            .filter((r) => r.archived && match(r.name))
            .map((r) => (
              <button className="line" key={r.id} onClick={() => show(r)}>
                {r.name}
              </button>
            ))}
        </>
      ) : (
        <>
          {admin && (
            <small>
              Export confidentiel de cet espace, hors pièces jointes et comptes.
            </small>
          )}
          {events.slice(0, 300).map(({ r, h }, i) => (
            <button key={i} className="line" onClick={() => show(r)}>
              <div className="grow">
                {r.name} · {h.type}
                <small>
                  {h.date} · {h.actor} · {h.text}
                </small>
              </div>
            </button>
          ))}
          {events.length > 300 && (
            <small>300 événements affichés. Affine ta recherche.</small>
          )}
        </>
      )}
    </section>
  );
}
