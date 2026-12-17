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
function Root() {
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
    const { data } = db.auth.onAuthStateChange((_, session) => {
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
  if (data)
    return (
      <App
        key={user}
        user={user}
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
                ? db.auth.signUp(credentials)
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
