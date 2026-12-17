import { Register } from "./Finance";
import type { Bill } from "./lib/ledger";
import { shift } from "./lib/model";
import { useRef, useState } from "react";
import { amounts, download } from "./lib/billing";
import type { Row, Space } from "./lib/model";
export type Remote = (
  body: Record<string, unknown>,
) => Promise<{ accepted?: boolean }>;
type Save = (text: string, type: string, subject?: string) => void;
export function Documents({
  lock,
  r,
  client,
  s,
  day,
  save,
  pending,
}: {
  lock: (busy: boolean) => void;
  r: Row;
  client?: Row;
  s: Space;
  day: string;
  save: (row: Row, text: string, type: string) => void;
  pending: boolean;
}) {
  const panel = useRef<HTMLDetailsElement>(null);
  const [doc, set] = useState<Bill>({
    kind: "Devis",
    number: "",
    date: day,
    expires: "",
    issuer: s.name,
    client: [client?.name, client?.email].filter(Boolean).join("\n"),
    description: r.name,
    price: r.amount ?? 0,
    quantity: 1,
    tax: 0,
    currency: s.currency,
    terms: "",
  });
  const [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const totals = amounts(doc);
  const reference = doc.kind + " " + doc.number.trim() + " · ";
  return (
    <>
      <Register
        r={r}
        day={day}
        pending={pending}
        record={(row, text) => save(row, text, "Paiement")}
        convert={(b) => {
          set({
            ...b,
            source: b.number,
            kind: "Facture",
            date: day,
            expires: shift(day, 30),
            number: "",
          });
          msg("");
          if (panel.current) {
            panel.current.open = true;
            panel.current.scrollIntoView({ block: "start" });
          }
        }}
      />
      <details ref={panel} className="brief">
        <summary>Devis et facture PDF</summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            msg("");
            if (
              ![doc.client, doc.issuer, doc.number, doc.description].every(
                (x) => x.trim(),
              )
            )
              return msg("Complète les champs obligatoires.");
            if (
              s.rows.some((item) =>
                item.history.some(
                  (h) =>
                    h.type === "PDF" &&
                    h.text.toUpperCase().startsWith(reference.toUpperCase()),
                ),
              )
            )
              return msg("Référence déjà utilisée dans cet espace.");
            wait(true);
            lock(true);
            try {
              await download(doc);
              save(
                {
                  ...r,
                  bills: [
                    { ...doc, number: doc.number.trim() },
                    ...(r.bills ?? []),
                  ],
                },
                reference +
                  totals.gross.toFixed(2) +
                  " " +
                  s.currency +
                  " TTC · " +
                  doc.date,
                "PDF",
              );
            } catch (err) {
              msg(String(err));
            } finally {
              wait(false);
              lock(false);
            }
          }}
        >
          {doc.source && <p>Devis {doc.source}</p>}
          <label>
            Document
            <select
              disabled={!!doc.source}
              value={doc.kind}
              onChange={(e) => set({ ...doc, kind: e.target.value })}
            >
              <option>Devis</option>
              <option>Facture</option>
            </select>
          </label>
          <label>
            Référence
            <input
              maxLength={26}
              required
              value={doc.number}
              onChange={(e) => set({ ...doc, number: e.target.value })}
            />
          </label>
          <div className="duo">
            <label>
              Émission
              <input
                required
                type="date"
                max={day}
                value={doc.date}
                onChange={(e) => set({ ...doc, date: e.target.value })}
              />
            </label>
            <label>
              {doc.kind === "Devis" ? "Validité" : "Date limite"}
              <input
                required
                type="date"
                min={doc.date}
                value={doc.expires}
                onChange={(e) => set({ ...doc, expires: e.target.value })}
              />
            </label>
          </div>
          {(["issuer", "client", "description", "terms"] as const).map(
            (field, i) => (
              <label key={field}>
                {
                  [
                    "Émetteur et mentions légales",
                    "Client et adresse",
                    "Prestation",
                    "Conditions de paiement et mentions complémentaires",
                  ][i]
                }
                <textarea
                  required={i !== 3}
                  maxLength={350}
                  value={doc[field]}
                  onChange={(e) => set({ ...doc, [field]: e.target.value })}
                />
              </label>
            ),
          )}
          <div className="duo">
            {(["quantity", "price", "tax"] as const).map((field, i) => (
              <label key={field}>
                {["Quantité", "Prix HT", "TVA (%)"][i]}
                <input
                  required
                  type="number"
                  step={i ? ".01" : "1"}
                  min={i ? 0 : 1}
                  max={[999, 999999, 100][i]}
                  key={doc.source || "new"}
                  defaultValue={doc[field]}
                  onChange={(e) =>
                    set({ ...doc, [field]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
          </div>
          <strong>
            Total TTC · {totals.gross.toFixed(2)} {s.currency}
          </strong>

          {error && <p role="alert">{error}</p>}
          <button disabled={pending || busy} className="primary">
            Télécharger le PDF
          </button>
        </form>
      </details>
    </>
  );
}

export function Compose({
  r,
  to,
  save,
  remote,
  pending,
}: {
  r: Row;
  to?: string;
  save: Save;
  remote?: Remote;
  pending: boolean;
}) {
  const [subject, S] = useState(
      r.history.find((h) => h.type === "Brouillon")?.subject ||
        "Suivi · " + r.name,
    ),
    [text, T] = useState(
      r.history.find((h) => h.type === "Brouillon")?.text || "",
    ),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [sent, D] = useState(false);
  async function run() {
    if (!remote || busy || sent) return;
    if (!confirm("Envoyer à " + to + " ?")) return;
    B(true);
    M("");
    try {
      const result = await remote({
        op: "send",
        to,
        subject,
        text,
        confirmed: true,
      });
      if (result.accepted) {
        D(true);
        M("Envoi accepté.");
        save(subject + " · " + to + "\n" + text, "E-mail envoyé");
      }
    } catch (e) {
      M(String(e));
    } finally {
      B(false);
    }
  }
  return (
    <details className="brief">
      <summary>Écrire un e-mail</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(text.trim(), "Brouillon", subject);
        }}
      >
        <small>{to || "Destinataire manquant"}</small>
        <label>
          Objet
          <input
            required
            maxLength={180}
            value={subject}
            onChange={(e) => S(e.target.value)}
          />
        </label>
        <label>
          Message
          <textarea
            rows={6}
            required
            maxLength={8000}
            value={text}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        {msg && <p role="status">{msg}</p>}
        <button disabled={busy || pending || sent || !text.trim()}>
          Garder le brouillon
        </button>
        {remote ? (
          <>
            <button
              className="primary"
              type="button"
              disabled={
                !to ||
                !subject.trim() ||
                !text.trim() ||
                pending ||
                busy ||
                sent
              }
              onClick={() => run()}
            >
              Confirmer l’envoi
            </button>
          </>
        ) : (
          <small>Brouillons uniquement</small>
        )}
      </form>
    </details>
  );
}
export function Messages({
  rows,
  show,
}: {
  rows: Row[];
  show: (r: Row) => void;
}) {
  const [filter, F] = useState(""),
    [q, Q] = useState("");
  const types = ["Brouillon", "Message", "E-mail envoyé"];
  const list = rows
    .flatMap((r) =>
      r.history
        .filter(
          (h) =>
            types.includes(h.type) &&
            (!filter || h.type === filter) &&
            (r.name + " " + (h.subject || "") + " " + h.text)
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .map((h) => ({ r, h })),
    )
    .sort((a, b) => b.h.date.localeCompare(a.h.date));
  return (
    <section>
      <div className="toolbar">
        <input
          placeholder="Chercher un message…"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <select
          aria-label="Type de message"
          value={filter}
          onChange={(e) => F(e.target.value)}
        >
          <option value="">Tous les messages</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>

      {list.length === 0 && <small>Aucun message.</small>}
      {list.map(({ r, h }, i) => (
        <button className="line" key={i} onClick={() => show(r)}>
          <div className="grow">
            <strong>{r.name}</strong>
            <small>
              {h.date} · {h.type}
            </small>
            {h.subject && <strong>{h.subject} · </strong>}
            {h.text.slice(0, 180)}
          </div>
        </button>
      ))}
    </section>
  );
}
