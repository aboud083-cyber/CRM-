import { PublicForm } from "./Marketing";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { demo, blank, type Space } from "./lib/model";
import App from "./App";
import "./style.css";
import { Launch, Access } from "./Launch";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
async function teamRequest(op: string, args: Record<string, unknown>) {
  if (!db) throw Error("Connexion requise");
  const { data, error } = await db.rpc("voltane_team", { op, args });
  if (error)
    throw Error(
      error.code === "PGRST202" ? "Équipes indisponibles." : error.message,
    );
  return data;
}
const storage = "sillage-v1";
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  location.protocol === "https:"
)
  void navigator.serviceWorker.register("/sw.js").catch(() => {});
function Root() {
  const [landing, showLanding] = useState(
      !db &&
        (location.search.includes("welcome") || location.protocol === "file:"),
    ),
    [recovery, C] = useState(false);

  const [user, U] = useState<string>(),
    [data, D] = useState<Space[]>(),
    [msg, M] = useState(""),
    [revision, R] = useState(0);
  useEffect(() => {
    if (!db) {
      if (
        url ||
        key ||
        (import.meta.env.PROD && import.meta.env.VITE_DEMO !== "true")
      ) {
        M("Connexion indisponible.");
        return;
      }
      const saved = localStorage.getItem(storage);
      try {
        D(saved ? JSON.parse(saved) : demo());
      } catch {
        M("Données locales illisibles.");
      }
      return;
    }
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        C(true);
        M("");
      }
      if (!session) C(false);

      U(session?.user.id);
      if (!session) D(undefined);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user || !db) return;
    let valid = true;
    D(undefined);
    db.from("private_crm")
      .select()
      .eq("user_id", user)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!valid) return;
        if (error) {
          M(error.message);
          return;
        }
        R(data?.revision || 0);
        D(data?.spaces || [blank("Mon espace")]);
        M("");
      });
    return () => {
      valid = false;
    };
  }, [user]);
  async function save(spaces: Space[]) {
    if (db) {
      const table = db.from("private_crm");
      const query = revision
        ? table
            .update({ spaces, revision: revision + 1 })
            .eq("revision", revision)
            .eq("user_id", user)
        : table.insert({ spaces, user_id: user });
      const { error } = await query.select().single();
      if (error)
        throw Error("Échec ou modification concurrente. Rechargez la page.");
      R(revision + 1);
    } else localStorage.setItem(storage, JSON.stringify(spaces));
    D(spaces);
  }
  if (landing && data)
    return <Launch db={null} enter={() => showLanding(false)} />;
  if (db && recovery && user)
    return (
      <div className="launch">
        <div className="shell">
          <section>
            <h2>Nouveau mot de passe</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  password = String(f.get("password"));
                if (password !== f.get("confirm"))
                  return M("Les mots de passe diffèrent.");
                const { error } = await db.auth.updateUser({ password });
                if (error) return M(error.message);
                C(false);
                M("");
              }}
            >
              <input
                required
                type="password"
                name="password"
                minLength={8}
                placeholder="Nouveau mot de passe"
              />
              <input
                required
                type="password"
                name="confirm"
                minLength={8}
                placeholder="Confirmer le mot de passe"
              />
              <button className="gold">Enregistrer</button>
            </form>
            {msg}
            <button onClick={() => db.auth.signOut()}>
              Retour à la connexion
            </button>
          </section>
        </div>
      </div>
    );
  if (data)
    return (
      <Access key={user} db={db}>
        {(account, labels, accountLabel, owner) => (
          <App
            openOwner={owner}
            account={account}
            labels={labels}
            accountLabel={accountLabel}
            db={db ?? undefined}
            key={user}
            user={user}
            remote={
              db
                ? async (body) => {
                    const { data } = await db.auth.getSession();
                    if (!data.session) throw Error("Reconnecte-toi.");
                    const response = await fetch("/api/sawda", {
                      method: "POST",
                      headers: {
                        Authorization: "Bearer " + data.session.access_token,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify(body),
                    });
                    const result = await response.json().catch(() => null);
                    if (!response.ok || !result)
                      throw Error(result?.error || "Service indisponible.");
                    return result;
                  }
                : undefined
            }
            request={db ? teamRequest : undefined}
            spaces={data}
            save={save}
            logout={db ? () => db?.auth.signOut() : undefined}
          />
        )}
      </Access>
    );
  if (db && !user) return <Launch db={db} enter={() => {}} />;
  return (
    <div className="launch">
      <div className="shell">
        <p>{msg || "sawda CRM…"}</p>
        {msg && <button onClick={() => location.reload()}>Réessayer</button>}
      </div>
    </div>
  );
}
const formId = new URLSearchParams(location.search).get("form");
createRoot(document.getElementById("root")!).render(
  formId === null ? <Root /> : <PublicForm db={db} id={formId} />,
);
