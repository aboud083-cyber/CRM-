import { useEffect, useState } from "react";
import { Plus, Users, RefreshCw } from "lucide-react";
import { blank, type Space } from "./lib/model";

export const roles = {
  admin: "Administrateur",
  manager: "Responsable",
  developer: "Développeur",
  agent: "Collaborateur",
  reader: "Lecteur",
};
type Role = keyof typeof roles;
type Member = { id: string; email: string; role: Role };
type Invite = Member & { passcode?: string; expires: string; name: string };
type Directory = {
  teams: { id: string; name: string; role: Role }[];
  invites: Invite[];
};
export type Team = {
  id: string;
  rev: number;
  role: Role;
  doc: Space;
  members: Member[];
  pending: Invite[];
};
export type Request = (
  op: string,
  args: Record<string, unknown>,
) => Promise<unknown>;

export function displayTeam(t: Team) {
  const names = new Map(t.members.map((m) => [m.id, m.email]));
  return {
    ...t.doc,
    rows: t.doc.rows.map((r) => ({
      ...r,
      owner: names.get(r.owner) || "Équipe",
    })),
  };
}
export function encodeTeam(t: Team, s: Space) {
  const ids = new Map(t.members.map((m) => [m.email, m.id]));
  return {
    ...s,
    seenAlerts: t.doc.seenAlerts,
    rows: s.rows
      .filter((r) => t.role !== "developer" || r.kind === "Tâches")
      .map((r) => {
        const owner = ids.get(r.owner);
        if (!owner) throw Error("Responsable requis.");
        return { ...r, owner };
      }),
  };
}
const options = Object.entries(roles).map(([v, label]) => (
  <option key={v} value={v}>
    {label}
  </option>
));
export function TeamPage({
  team,
  user,
  s,
  request,
  change,
}: {
  team?: Team;
  user?: string;
  s: Space;
  request?: Request;
  change: (t?: Team) => void;
}) {
  const [codes, code] = useState<Record<string, string>>({});
  const [directory, list] = useState<Directory>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [version, reload] = useState(0);
  useEffect(() => {
    if (!request) return;
    let valid = true;
    request("list", {})
      .then((d) => {
        if (valid) list(d as Directory);
      })
      .catch((e) => {
        if (valid) fail(e.message);
      });
    return () => {
      valid = false;
    };
  }, [request, version]);
  async function perform(op: string, args: Record<string, unknown> = {}) {
    if (!request || busy) return;
    fail("");
    wait(true);
    try {
      const result = await request(op, { team: team?.id, ...args });
      if (op !== "decline") change(result as Team);
      reload((v) => v + 1);
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="teams">
      {error && <p role="alert">{error}</p>}
      {!request && <p>Partage indisponible en démo</p>}
      <div className="dashboard">
        <section>
          <div className="bar">
            <h2>
              <Users /> Mes équipes
            </h2>
            <button
              disabled={busy || !request}
              aria-label="Actualiser les équipes"
              onClick={() => {
                fail("");
                reload((v) => v + 1);
                if (team) perform("load");
              }}
            >
              <RefreshCw />
            </button>
          </div>
          {team && (
            <button className="line" onClick={() => change()}>
              Retour à mes espaces privés
            </button>
          )}
          {directory?.teams.map((t) => (
            <button
              key={t.id}
              className="line"
              disabled={busy}
              onClick={() => perform("load", { team: t.id })}
            >
              <div className="grow">
                {t.name}
                <small>{roles[t.role]}</small>
              </div>
              {t.id === team?.id ? "Active" : "Ouvrir"}
            </button>
          ))}
          {!directory?.teams.length && <p>Aucune équipe partagée.</p>}
          <h3>Invitations reçues</h3>
          {!directory?.invites.length && (
            <small>Aucune invitation en attente.</small>
          )}
          {directory?.invites.map((i) => (
            <div key={i.id}>
              <p>
                {i.name} · {roles[i.role]}
              </p>
              <small>
                Expire le {new Date(i.expires).toLocaleDateString("fr-FR")}
              </small>
              <label>
                Code d’invitation
                <input
                  autoComplete="off"
                  placeholder="Fourni par l’administrateur"
                  value={codes[i.id] || ""}
                  onChange={(e) => code({ ...codes, [i.id]: e.target.value })}
                />
              </label>
              <div className="toolbar">
                <button
                  disabled={busy || !codes[i.id]?.trim()}
                  onClick={() =>
                    perform("accept", {
                      id: i.id,
                      passcode: codes[i.id].trim(),
                    })
                  }
                >
                  Accepter
                </button>
                <button
                  disabled={busy}
                  onClick={() => perform("decline", { id: i.id })}
                >
                  Refuser
                </button>
              </div>
            </div>
          ))}
        </section>
        <section>
          {!team ? (
            <>
              <h2>Créer une équipe</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    name = String(f.get("name")).trim();
                  if (name)
                    perform("create", {
                      doc: f.has("copy")
                        ? { ...s, name, seenAlerts: [] }
                        : blank(name),
                    });
                }}
              >
                <label>
                  Nom de l’entreprise
                  <input name="name" required placeholder="Atelier Horizon" />
                </label>
                <label>
                  <input type="checkbox" name="copy" /> Copier les données de «{" "}
                  {s.name} »
                </label>
                <small>
                  Copie indépendante · Toutes les fiches vous seront attribuées.
                </small>
                <button
                  disabled={!request || busy || !directory}
                  className="primary"
                >
                  <Plus />
                  Créer une équipe
                </button>
              </form>
            </>
          ) : (
            <>
              <h2>{s.name}</h2>
              <em>{roles[team.role]}</em>
              {team.role === "admin" && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget,
                      f = new FormData(form);
                    await perform("invite", {
                      email: f.get("email"),
                      role: f.get("role"),
                    });
                  }}
                >
                  <label>
                    Adresse du destinataire
                    <input type="email" name="email" required />
                  </label>
                  <label>
                    Rôle
                    <select name="role" defaultValue="reader">
                      {options}
                    </select>
                  </label>
                  <small>Invitation interne · 7 jours · Sans e-mail</small>
                  <button disabled={busy} className="primary">
                    Inviter
                  </button>
                </form>
              )}
              {team.pending.map((i) => (
                <div className="line" key={i.id}>
                  <div className="grow">
                    {i.email}
                    {i.passcode ? (
                      <label>
                        Code à transmettre en privé
                        <input
                          aria-label="Code à transmettre"
                          readOnly
                          value={i.passcode}
                          onFocus={(e) => e.target.select()}
                        />
                      </label>
                    ) : (
                      <small>Protection des invitations indisponible</small>
                    )}
                    <small>
                      {roles[i.role]} · jusqu’au{" "}
                      {new Date(i.expires).toLocaleDateString("fr-FR")}
                    </small>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => perform("cancel", { id: i.id })}
                  >
                    Annuler
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      </div>
      {team && (
        <section>
          <h2>
            {team.role === "reader" || team.role === "agent"
              ? "Mon accès"
              : "Membres"}
          </h2>
          {team.members.map((m) => (
            <div className="line" key={m.id}>
              <div className="grow">
                {m.email}
                {user === m.id ? " · Moi" : ""}
              </div>
              {team.role === "admin" && user !== m.id ? (
                <>
                  <select
                    disabled={busy}
                    aria-label={"Rôle de " + m.email}
                    value={m.role}
                    onChange={(e) => {
                      if (
                        confirm(
                          "Changer les droits de " +
                            m.email +
                            " ? En lecture seule ses fiches te seront réattribuées.",
                        )
                      )
                        perform("role", { id: m.id, role: e.target.value });
                    }}
                  >
                    {options}
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Retirer cet accès et reprendre les fiches de " +
                            m.email +
                            " ?",
                        )
                      )
                        perform("remove", { id: m.id });
                    }}
                  >
                    Retirer
                  </button>
                </>
              ) : (
                <em>{roles[m.role]}</em>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function Branding({ s }: { s: Space }) {
  const [logo, set] = useState(s.brand?.logo || ""),
    [error, fail] = useState("");
  return (
    <fieldset>
      <legend>Identité visuelle</legend>
      <label>
        Couleur d’accent
        <select name="accent" defaultValue={s.brand?.accent || "gold"}>
          <option value="gold">Gold · Or</option>
          <option value="mint">Emerald · Émeraude</option>
          <option value="midnight">Midnight Blue</option>
          <option value="titanium">Titanium</option>
          <option value="coral">Corail</option>
          <option value="lilac">Lilas</option>
        </select>
      </label>
      <input type="hidden" name="logo" value={logo} />
      <label>
        Logo PNG, JPEG ou WebP · 2 Mo maximum
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              if (
                file.size > 2000000 ||
                !["image/png", "image/jpeg", "image/webp"].includes(file.type)
              )
                throw Error();
              const img = await createImageBitmap(file),
                c = document.createElement("canvas"),
                ratio = Math.min(1, 180 / img.width, 100 / img.height);
              c.width = Math.max(1, Math.round(img.width * ratio));
              c.height = Math.max(1, Math.round(img.height * ratio));
              c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
              img.close();
              set(c.toDataURL());
              fail("");
            } catch {
              fail("Image invalide ou supérieure à 2 Mo.");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {logo.startsWith("data:image/png;base64,") && (
        <>
          <img className="company" alt="Logo de l’entreprise" src={logo} />
          <button type="button" onClick={() => set("")}>
            Retirer le logo
          </button>
        </>
      )}
    </fieldset>
  );
}
