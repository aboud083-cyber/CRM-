import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Copy, RefreshCw, Mail, Users } from "lucide-react";
type Account = {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at?: string;
  last_seen?: string;
  visit_days?: number;
  state: string;
  deadline?: string;
  gift_until?: string;
  paid_until?: string;
  linkedin: boolean;
  plan?: string;
};
type Message = {
  id: string;
  email: string;
  message: string;
  handled: boolean;
  sent: string;
};
type Page = {
  accounts: Account[];
  total: number;
  linkedin: number;
  week: number;
  returning: number;
  pending: number;
};
const date = (v?: string) =>
  v
    ? new Date(v).toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
const actions = {
  suspend: "Suspendre",
  resume: "Réactiver",
  gift: "Offrir l’abonnement",
  extend: "Prolonger l’essai",
};
type Action = keyof typeof actions;
async function portal(
  db: SupabaseClient,
  op: string,
  args: Record<string, unknown> = {},
) {
  const { data, error } = await db.rpc("sawda_portal", { op, args });
  if (error)
    throw Error(
      error.code === "PGRST202" ? "Service indisponible." : error.message,
    );
  return data;
}
export function Feedback({ db }: { db: SupabaseClient }) {
  const [msg, set] = useState(""),
    [notice, tell] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="feedback"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        tell("");
        try {
          const {
            data: { session },
          } = await db.auth.getSession();
          if (!session) throw Error("Reconnectez-vous.");
          const message = msg.trim();
          const response = await fetch("/api/feedback", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + session.access_token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ message }),
          });
          if (response.status === 404 || response.status === 405) {
            // Le serveur Vite local ne charge pas les fonctions Vercel.
            await portal(db, "feedback", { message });
          } else {
            const result = await response.json().catch(() => null);
            if (!response.ok || !result?.saved)
              throw Error(
                result?.error || "Impossible de confirmer la réception.",
              );
          }
          set("");
          tell("Merci pour votre retour.");
        } catch (e) {
          tell(String(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h3>Donner mon avis</h3>
      <label>
        Votre retour et votre adresse e-mail seront transmis au propriétaire du
        CRM par e-mail.
        <textarea
          rows={4}
          required
          maxLength={2000}
          placeholder="Une idée ou un blocage ? Évitez les données client."
          value={msg}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button disabled={busy || !msg.trim()}>Envoyer mon avis</button>
      <span role="status">{notice}</span>
    </form>
  );
}
export function Owner({
  db,
  refresh,
}: {
  db: SupabaseClient;
  refresh: () => void;
}) {
  const [page, set] = useState<Page>(),
    [messages, inbox] = useState<Message[]>([]),
    [mail, tab] = useState(false),
    [search, find] = useState(""),
    [state, filter] = useState(""),
    [linkedin, source] = useState(false),
    [offset, move] = useState(0),
    [revision, reload] = useState(0),
    [busy, wait] = useState(false),
    [loading, load] = useState(true),
    [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [days, duration] = useState(14),
    [choice, choose] = useState<{ account: Account; op: Action }>();
  const url = location.origin + "/?utm_source=linkedin";
  useEffect(() => {
    let valid = true;
    load(true);
    fail("");
    const timer = setTimeout(async () => {
      try {
        const [list, feedback] = await Promise.all([
          portal(db, "list", {
            search: search.trim(),
            state,
            linkedin,
            offset: mail ? 0 : offset,
          }),
          mail ? portal(db, "messages", { offset }) : null,
        ]);
        if (valid) {
          set(list);
          inbox(feedback?.items || []);
        }
      } catch (e) {
        if (valid) {
          fail(String(e));
          set(undefined);
          inbox([]);
        }
      } finally {
        if (valid) load(false);
      }
    }, 200);
    return () => {
      valid = false;
      clearTimeout(timer);
    };
  }, [mail, offset, revision, search, state, linkedin, db]);
  function reset() {
    move(0);
    choose(undefined);
    tell("");
  }
  async function change(op: Action | "handle", id: string, handled?: boolean) {
    wait(true);
    fail("");
    tell("");
    try {
      await portal(db, op, { id, days, handled });
      reset();
      tell("Modification enregistrée.");
      reload((x) => x + 1);
      refresh();
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  const timed = choice?.op === "gift" || choice?.op === "extend";
  return (
    <div className="console">
      <div className="owner8">
        {[
          ["Inscriptions LinkedIn", page?.linkedin],
          ["Visiteurs · 7 jours", page?.week],
          ["Visites sur plusieurs jours", page?.returning],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <h2>{v ?? "—"}</h2>
          </div>
        ))}
      </div>
      <div className="controls">
        <input
          readOnly
          aria-label="Lien LinkedIn"
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              tell("Lien copié.");
            } catch {
              tell("Sélectionnez le lien pour le copier.");
            }
          }}
        >
          <Copy />
          Copier le lien LinkedIn
        </button>
      </div>
      <div className="controls">
        <button
          aria-pressed={!mail}
          onClick={() => {
            reset();
            tab(false);
          }}
        >
          <Users />
          Utilisateurs
        </button>
        <button
          aria-pressed={mail}
          onClick={() => {
            reset();
            tab(true);
          }}
        >
          <Mail />
          Retours · {page?.pending ?? 0} à lire
        </button>
        <button
          aria-label="Actualiser les comptes"
          onClick={() => {
            reload((x) => x + 1);
            refresh();
          }}
        >
          <RefreshCw />
        </button>
      </div>
      {!mail && (
        <div className="controls">
          <input
            aria-label="Rechercher par e-mail"
            type="search"
            placeholder="Rechercher par e-mail"
            value={search}
            onChange={(e) => {
              reset();
              find(e.target.value);
            }}
          />
          <select
            aria-label="Filtrer par statut"
            value={state}
            onChange={(e) => {
              reset();
              filter(e.target.value);
            }}
          >
            <option value="">Tous les statuts</option>
            {[
              "Propriétaire",
              "Non confirmé",
              "Essai",
              "Expiré",
              "Abonné",
              "Offert",
              "Suspendu",
              "Permanent",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            aria-pressed={linkedin}
            onClick={() => {
              reset();
              source(!linkedin);
            }}
          >
            LinkedIn
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{loading ? "Chargement…" : notice}</p>
      {!loading &&
        page &&
        (mail ? (
          <>
            {!messages.length && <p>Aucun retour</p>}
            {messages.slice(0, 20).map((m) => (
              <div className="entry" key={m.id}>
                <strong>{m.email}</strong> · {date(m.sent)}
                <p>{m.message}</p>
                <button
                  disabled={busy}
                  onClick={() => change("handle", m.id, !m.handled)}
                >
                  {m.handled ? "Marquer à lire" : "Marquer comme lu"}
                </button>
              </div>
            ))}
          </>
        ) : (
          <>
            <small>{page.total} compte(s)</small>
            {page.accounts.map((a) => (
              <div className="entry" key={a.id}>
                <strong>{a.email}</strong> <b>{a.state}</b>{" "}
                {a.linkedin && "· LinkedIn"}
                <p>
                  Inscription · {date(a.created_at)}　Connexion ·{" "}
                  {date(a.last_sign_in_at)}
                </p>
                <p>
                  Dernière visite · {date(a.last_seen)}　Jours de visite ·{" "}
                  {a.visit_days || 0}
                </p>
                {["Essai", "Expiré"].includes(a.state) && (
                  <p>Fin d’essai · {date(a.deadline)}</p>
                )}
                {a.gift_until && (
                  <p>Accès offert jusqu’au {date(a.gift_until)}</p>
                )}
                {a.plan && (
                  <p>
                    {a.plan} · {date(a.paid_until)}
                  </p>
                )}
                <div className="controls">
                  {(Object.keys(actions) as Action[])
                    .filter(
                      (op) =>
                        a.state !== "Propriétaire" &&
                        (a.state === "Suspendu"
                          ? op === "resume"
                          : op === "suspend" ||
                            (["Essai", "Expiré"].includes(a.state) &&
                              op !== "resume") ||
                            (op === "gift" && a.state === "Offert")),
                    )
                    .map((op) => (
                      <button
                        key={op}
                        disabled={busy}
                        onClick={() => {
                          choose({ account: a, op });
                          duration(op === "gift" ? 30 : 14);
                          tell("");
                        }}
                      >
                        {actions[op]}
                      </button>
                    ))}
                </div>
                {choice?.account.id === a.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void change(choice.op, a.id);
                    }}
                  >
                    <strong>
                      {actions[choice.op]} · {a.email}
                    </strong>
                    {timed ? (
                      <label>
                        Jours supplémentaires, après la période restante
                        <input
                          type="number"
                          min={1}
                          max={365}
                          required
                          value={days || ""}
                          onChange={(e) => duration(Number(e.target.value))}
                        />
                      </label>
                    ) : (
                      choice.op === "suspend" && (
                        <p>
                          Bloque le CRM sans supprimer les données ni arrêter la
                          facturation.
                        </p>
                      )
                    )}
                    <div className="controls">
                      <button className="gold" disabled={busy}>
                        Confirmer
                      </button>
                      <button type="button" onClick={() => choose(undefined)}>
                        Annuler
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </>
        ))}
      <div className="controls">
        <button
          disabled={loading || !offset}
          onClick={() => {
            choose(undefined);
            move(offset - 20);
          }}
        >
          Précédent
        </button>
        <span>{offset / 20 + 1}</span>
        <button
          disabled={
            loading ||
            (mail ? messages.length <= 20 : offset + 20 >= (page?.total || 0))
          }
          onClick={() => {
            choose(undefined);
            move(offset + 20);
          }}
        >
          Suivant
        </button>
      </div>
    </div>
  );
}
