import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
const local = new Map<string, File>();
const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
export function Attachments({
  lock,
  db,
  path,
  record,
  archived,
}: {
  db?: SupabaseClient;
  lock: (value: boolean) => void;
  path: string;
  record: (name: string) => void;
  archived?: boolean;
}) {
  const [opened, O] = useState(false),
    [names, N] = useState<string[]>([]),
    [url, U] = useState(""),
    [pdf, P] = useState(false),
    [busy, B] = useState(false),
    [error, E] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    if (!opened) return;
    let active = true;
    async function list() {
      if (!db) {
        N(
          [...local.keys()]
            .filter((k) => k.startsWith(path + "/"))
            .map((k) => k.slice(path.length + 1)),
        );
        return;
      }
      const files: string[] = [];
      for (let offset = 0; active; offset += 100) {
        const { data, error } = await db.storage
          .from("voltane-v7")
          .list(path, { limit: 100, offset });
        if (!active) return;
        if (error) {
          E(
            "Stockage indisponible. Vérifie la migration 003_documents.sql et tes droits.",
          );
          return;
        }
        files.push(...data.map((x) => x.name));
        if (data.length < 100) break;
      }
      if (active) N(files);
    }
    void list().catch(() => E("Lecture impossible."));
    return () => {
      active = false;
    };
  }, [db, path, opened]);
  async function act(fn: () => Promise<void>) {
    B(true);
    lock(true);
    E("");
    try {
      await fn();
    } catch {
      E(
        "Opération impossible. Vérifie le réseau, tes droits et la migration 003_documents.sql.",
      );
    } finally {
      B(false);
      lock(false);
    }
  }
  async function read(name: string, preview: boolean) {
    const key = path + "/" + name;
    const blob = db
      ? (await db.storage.from("voltane-v7").download(key)).data
      : local.get(key);
    if (!blob || !allowed.includes(blob.type)) throw Error();
    const link = URL.createObjectURL(blob);
    if (preview) {
      P(blob.type === "application/pdf");
      U(link);
    } else {
      const a = document.createElement("a");
      a.href = link;
      a.download = name.slice(37);
      a.click();
      setTimeout(() => URL.revokeObjectURL(link), 30000);
    }
  }
  return (
    <details className="brief" onToggle={(e) => O(e.currentTarget.open)}>
      <summary>Pièces jointes</summary>
      <small>
        Contrats PDF et images PNG, JPEG, WebP · 10 Mo par fichier.{" "}
        {!db && "Démo temporaire, fichiers effacés au rechargement."}
      </small>
      {!archived && (
        <label>
          Joindre un fichier
          <input
            type="file"
            disabled={busy}
            accept={allowed.join(",")}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (!allowed.includes(f.type) || !f.size || f.size > 10485760)
                return E("Format ou taille non autorisé.");
              void act(async () => {
                const name =
                  crypto.randomUUID() +
                  "-" +
                  f.name
                    .normalize("NFD")
                    .replace(/\p{M}/gu, "")
                    .replace(/[^a-zA-Z0-9._-]/g, "_")
                    .slice(-150);
                const key = path + "/" + name;
                if (db) {
                  const { error } = await db.storage
                    .from("voltane-v7")
                    .upload(key, f, { upsert: false });
                  if (error) throw error;
                } else local.set(key, f);
                N((n) => [...new Set([name, ...n])]);
                record(name.slice(37));
              });
            }}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {names.map((n) => (
        <div className="toolbar" key={n}>
          <strong className="grow">{n.slice(37)}</strong>
          <button disabled={busy} onClick={() => act(() => read(n, true))}>
            Aperçu
          </button>
          <button disabled={busy} onClick={() => act(() => read(n, false))}>
            Télécharger
          </button>
        </div>
      ))}
      {url && (
        <>
          <button onClick={() => U("")}>Fermer l’aperçu</button>
          {pdf ? (
            <iframe
              title="Document PDF"
              src={url}
              style={{ width: "100%", height: 420, border: 0 }}
            />
          ) : (
            <img src={url} alt="Pièce jointe" style={{ maxWidth: "100%" }} />
          )}
        </>
      )}
    </details>
  );
}
