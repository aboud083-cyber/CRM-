import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Plus,
  Copy,
  ExternalLink,
  RefreshCw,
  Megaphone,
  Trash2,
} from "lucide-react";
import {
  approve,
  audience,
  type Campaign,
  type FormInfo,
} from "./lib/marketing";
import type { Space, Row } from "./lib/model";
export function PublicForm({
  db,
  id,
}: {
  db: SupabaseClient | null;
  id: string;
}) {
  const [info, set] = useState<FormInfo>(),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [sent, S] = useState(false);
  useEffect(() => {
    if (!db || !/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(id)) {
      E("Formulaire indisponible.");
      return;
    }
    void db
      .rpc("sawda_form", { form_id: id })
      .then(({ data, error }) =>
        error ? E("Formulaire indisponible.") : set(data),
      );
  }, [db, id]);
  return (
    <main className="publicLead">
      <section>
        <small>sawda CRM</small>
        {sent ? (
          <h1>Merci, votre demande a été reçue.</h1>
        ) : info ? (
          <>
            <h1>{info.title}</h1>
            <p>{info.description}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!db || busy) return;
                const f = new FormData(e.currentTarget);
                B(true);
                E("");
                try {
                  const { error } = await db.rpc("sawda_form", {
                    form_id: id,
                    entry: {
                      ...Object.fromEntries(f),
                      consent: f.has("consent"),
                    },
                  });
                  if (error)
                    E(
                      error.message.includes("Limite")
                        ? "Trop de demandes. Réessayez plus tard."
                        : "Envoi impossible. Vérifiez les champs ou réessayez plus tard.",
                    );
                  else S(true);
                } catch {
                  E("Connexion indisponible.");
                } finally {
                  B(false);
                }
              }}
            >
              <label>
                Nom complet
                <input
                  required
                  autoComplete="name"
                  name="name"
                  maxLength={100}
                  pattern=".*\S.*"
                />
              </label>
              <label>
                E-mail
                <input
                  required
                  type="email"
                  autoComplete="email"
                  name="email"
                  maxLength={254}
                />
              </label>
              <label>
                Votre demande
                <textarea required rows={4} name="message" maxLength={1000} />
              </label>
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="leadTrap"
              />
              <label className="leadCheck">
                <input required type="checkbox" name="consent" />
                J’accepte que {info.publisher} utilise mes coordonnées pour
                répondre à cette demande.
              </label>
              <button className="primary" disabled={busy}>
                Envoyer ma demande
              </button>
            </form>
          </>
        ) : (
          !error && <p>Chargement…</p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
export function Marketing({
  db,
  workspace,
  s,
  day,
  self,
  save,
  pending,
  show,
}: {
  db?: SupabaseClient;
  workspace: string;
  s: Space;
  day: string;
  self: string;
  save: (s: Space, after: () => void) => Promise<void>;
  pending: boolean;
  show: (r: Row) => void;
}) {
  const [list, set] = useState<Campaign[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [chosen, C] = useState(""),
    [draft, D] = useState(false),
    [note, N] = useState("");
  const [steps, P] = useState([
    { action: "Répondre à la demande", delay: 0 },
    { action: "Faire le point", delay: 3 },
  ]);
  const active = list.find((c) => c.id === chosen) || list[0];
  const data = useMemo(() => active && audience(s, active), [s, active]);
  const link = active ? location.origin + "/?form=" + active.id : "";
  const lock = busy || pending;
  async function request(op: string, args: Record<string, unknown> = {}) {
    if (!db) {
      E("La publication nécessite une connexion à Supabase.");
      return;
    }
    B(true);
    E("");
    N("");
    try {
      const { data, error } = await db.rpc("sawda_marketing", {
        op,
        workspace,
        args,
      });
      if (error) {
        E(
          error.code === "PGRST202"
            ? "Appliquez la migration 010 dans Supabase."
            : "Opération impossible. Vérifiez vos droits et les champs.",
        );
        return;
      }
      set(data);
      if (op === "create") {
        D(false);
        C(data[0].id);
        N("Campagne publiée");
      }
    } catch {
      E("Connexion indisponible.");
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    void request("list");
  }, [workspace, db]);
  return (
    <div className="flows marketing">
      <div className="flowTop">
        <h2>
          <Megaphone /> Campagnes
        </h2>
        <div className="segmentRow">
          <button disabled={lock} onClick={() => request("list")}>
            <RefreshCw size={16} />
            Actualiser
          </button>
          <button
            className="primary"
            disabled={lock}
            onClick={() => {
              D(true);
              N("");
              P([
                { action: "Répondre à la demande", delay: 0 },
                { action: "Faire le point", delay: 3 },
              ]);
            }}
          >
            <Plus />
            Nouvelle campagne
          </button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {note && <p role="status">{note}</p>}
      {draft ? (
        <form
          className="flowGrid"
          onSubmit={(e) => {
            e.preventDefault();
            if (!lock)
              void request("create", {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                steps,
              });
          }}
        >
          <section>
            <h2>Formulaire public</h2>
            <label>
              Titre de la campagne
              <input name="title" required maxLength={90} />
            </label>
            <label>
              Organisme qui recueille les demandes
              <input name="publisher" required maxLength={100} />
            </label>
            <label>
              Présentation et informations de confidentialité
              <textarea name="description" rows={5} maxLength={500} required />
            </label>
            <small>
              Les visiteurs renseignent leur nom, leur e-mail et leur demande.
            </small>
          </section>
          <section>
            <h2>Séquence de tâches</h2>
            {steps.map((x, i) => (
              <div className="sequenceStep" key={i}>
                <label>
                  Étape {i + 1}
                  <input
                    required
                    maxLength={80}
                    value={x.action}
                    onChange={(e) =>
                      P(
                        steps.map((v, j) =>
                          j === i ? { ...v, action: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Jour +
                  <input
                    type="number"
                    min={i ? steps[i - 1].delay : 0}
                    max={365}
                    required
                    value={Number.isNaN(x.delay) ? "" : x.delay}
                    onChange={(e) =>
                      P(
                        steps.map((v, j) =>
                          j === i ? { ...v, delay: e.target.valueAsNumber } : v,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label={"Retirer l’étape " + (i + 1)}
                  onClick={() => P(steps.filter((_, j) => j !== i))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {steps.length < 5 && (
              <button
                type="button"
                onClick={() =>
                  P([
                    ...steps,
                    {
                      action: "",
                      delay: Math.min(365, (steps.at(-1)?.delay || 0) + 1),
                    },
                  ])
                }
              >
                + Ajouter une étape
              </button>
            )}
            <small>
              Délais à partir de la validation. Aucun envoi automatique.
            </small>
            <div className="flowTop">
              <button type="button" disabled={lock} onClick={() => D(false)}>
                Annuler
              </button>
              <button disabled={lock || !db} className="primary">
                Publier le formulaire
              </button>
            </div>
          </section>
        </form>
      ) : active && data ? (
        <>
          <div className="switches">
            {list.map((c) => (
              <button
                key={c.id}
                aria-pressed={c === active}
                disabled={lock}
                onClick={() => {
                  C(c.id);
                  N("");
                }}
              >
                {c.title} · {c.inbox.length}
              </button>
            ))}
          </div>
          <section>
            <div className="flowTop">
              <h2>{active.title}</h2>
              <strong>{active.active ? "En ligne" : "Suspendue"}</strong>
            </div>
            <div className="segmentRow">
              {active.active && (
                <>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link);
                        N("Lien copié");
                      } catch {
                        N(link);
                      }
                    }}
                  >
                    <Copy size={16} />
                    Copier le lien
                  </button>
                  <a href={link} target="_blank" rel="noreferrer">
                    Ouvrir le formulaire <ExternalLink size={14} />
                  </a>
                </>
              )}
              <button
                disabled={lock}
                onClick={() =>
                  request("toggle", { id: active.id, active: !active.active })
                }
              >
                {active.active ? "Suspendre" : "Republier"}
              </button>
              {!active.active && (
                <button
                  disabled={lock}
                  onClick={() => {
                    if (
                      confirm(
                        "Supprimer cette campagne et les demandes en attente ? Les contacts et tâches seront conservés.",
                      )
                    )
                      void request("delete", { id: active.id });
                  }}
                >
                  Supprimer
                </button>
              )}
            </div>
            <div className="tiles">
              {[
                ["Demandes reçues", active.received],
                ["Contacts validés", data.members.size],
                ["Clients gagnés", data.converted.size],
                [
                  "Conversion",
                  data.prospects
                    ? Math.round((100 * data.converted.size) / data.prospects) +
                      " %"
                    : "—",
                ],
              ].map(([label, n]) => (
                <div key={label} className="slip">
                  {label}
                  <strong>{n}</strong>
                </div>
              ))}
            </div>
            <small>
              Conversion sur {data.prospects} prospects hors clients existants,
              selon les projets gagnés liés au contact.
            </small>
            <div className="segmentRow">
              {active.steps.map((x, i) => (
                <span className="slip" key={i}>
                  J+{x.delay} · {x.action}
                </span>
              ))}
            </div>
          </section>
          <section>
            <h2>Demandes à valider · {active.inbox.length}</h2>
            {data.inbox.map(({ lead, existing, reason }) => (
              <form
                className="inquiry"
                key={lead.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (lock || reason) return;
                  const next = approve(
                    s,
                    active,
                    lead.id,
                    day,
                    self,
                    new FormData(e.currentTarget).has("plan"),
                  );
                  if (next !== s)
                    void save(next, () => {
                      void request("dismiss", { id: active.id, lead: lead.id });
                    });
                }}
              >
                <b>{lead.name}</b>
                <small>
                  {lead.email} · {new Date(lead.sent).toLocaleString("fr-FR")}
                </small>
                <p>{lead.message}</p>
                {reason ? (
                  <strong>{reason}</strong>
                ) : (
                  !!active.steps.length && (
                    <label className="leadCheck">
                      <input type="checkbox" name="plan" />
                      Planifier les {active.steps.length} étapes
                    </label>
                  )
                )}
                <div className="segmentRow">
                  {!reason && (
                    <button className="primary" disabled={lock}>
                      {existing ? "Rattacher au contact" : "Créer le contact"}
                    </button>
                  )}
                  {existing && (
                    <button type="button" onClick={() => show(existing)}>
                      Voir la fiche
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={lock}
                    onClick={() => {
                      if (
                        reason === "Déjà validée" ||
                        confirm(
                          "Retirer cette demande de la boîte de réception ?",
                        )
                      )
                        void request("dismiss", {
                          id: active.id,
                          lead: lead.id,
                        });
                    }}
                  >
                    Retirer
                  </button>
                </div>
              </form>
            ))}
          </section>
          <section>
            <h2>
              Suivi · {data.tasks.filter((t) => t.done).length} /{" "}
              {data.tasks.length} tâches terminées
            </h2>
            <details>
              <summary>
                Contacts de la campagne · {data.contacts.length}
              </summary>
              {data.contacts.map((r) => (
                <button className="cxItem" key={r.id} onClick={() => show(r)}>
                  {r.name}
                  <small>
                    {data.converted.has(r.id) ? "Client gagné" : r.owner}
                  </small>
                </button>
              ))}
            </details>
            {data.tasks.slice(0, 50).map((r) => (
              <button className="cxItem" key={r.id} onClick={() => show(r)}>
                {r.name}
                <small>{r.done ? "Terminée" : r.due}</small>
              </button>
            ))}
          </section>
        </>
      ) : (
        !busy && <section>Aucune campagne publiée</section>
      )}
    </div>
  );
}
