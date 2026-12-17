import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import { demo, blank, type Space } from "./lib/model";
import App from "./App";
import "./style.css";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
async function teamRequest(op: string, args: Record<string, unknown>) {
  if (!db) throw Error("Connexion requise");
  const { data, error } = await db.rpc("voltane_team", { op, args });
  if (error)
    throw Error(
      error.code === "PGRST202"
        ? "Équipes non activées. Appliquez la migration 002_teams.sql dans Supabase."
        : error.message,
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
  const [forgot, F] = useState(false),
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
        M("Configuration Supabase incomplète.");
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
  if (db && ((recovery && user) || (forgot && !user)))
    return (
      <main>
        <section>
          <h2>{recovery ? "Nouveau mot de passe" : "Mot de passe oublié"}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (recovery) {
                const password = String(f.get("password"));
                if (password !== f.get("confirm"))
                  return M("Les mots de passe diffèrent.");
                const { error } = await db.auth.updateUser({ password });
                if (error) return M(error.message);
                C(false);
                F(false);
                M("");
              } else {
                const { error } = await db.auth.resetPasswordForEmail(
                  String(f.get("email")),
                  { redirectTo: location.origin + "/" },
                );
                M(
                  error
                    ? "Demande impossible. Réessaie plus tard."
                    : "Si ce compte existe, un lien a été envoyé.",
                );
              }
            }}
          >
            {recovery ? (
              <>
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
              </>
            ) : (
              <input required type="email" name="email" placeholder="E-mail" />
            )}
            <button className="primary">
              {recovery ? "Enregistrer" : "Envoyer le lien"}
            </button>
          </form>
          {msg}
          <button
            onClick={() => {
              if (recovery) void db.auth.signOut();
              F(false);
              M("");
            }}
          >
            Retour à la connexion
          </button>
        </section>
      </main>
    );
  if (data)
    return (
      <App
        db={db ?? undefined}
        key={user}
        user={user}
        remote={
          db
            ? async (body) => {
                const { data } = await db.auth.getSession();
                if (!data.session) throw Error("Reconnecte-toi.");
                const response = await fetch("/api/voltane", {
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
    );
  return (
    <main>
      <section>
        <h2>Voltane CRM</h2>
        {db && !user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                credentials = {
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                };
              const register =
                (e.nativeEvent as SubmitEvent).submitter?.id === "register";
              const { error } = await (register
                ? db.auth.signUp({
                    ...credentials,
                    options: { emailRedirectTo: location.origin + "/" },
                  })
                : db.auth.signInWithPassword(credentials));
              M(
                error?.message ||
                  (register ? "Vérifiez votre boîte mail." : ""),
              );
            }}
          >
            <input name="email" placeholder="E-mail" type="email" required />
            <input
              name="password"
              placeholder="Mot de passe"
              type="password"
              minLength={8}
              required
            />
            <button className="primary">Connexion</button>
            <button id="register">Créer un compte</button>
            <button
              type="button"
              onClick={() => {
                F(true);
                M("");
              }}
            >
              Mot de passe oublié ?
            </button>
          </form>
        ) : (
          !msg && "Chargement…"
        )}
        {msg}
        <button onClick={() => location.reload()}>Réessayer</button>
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
