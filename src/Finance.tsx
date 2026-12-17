import { useState } from "react";
import {
  ArrowUpRight,
  Wallet,
  Clock3,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import { balance, ledger, money, pay, type Bill } from "./lib/ledger";
import { download } from "./lib/billing";
import type { Space, Row } from "./lib/model";
export function Finance({
  s,
  day,
  show,
}: {
  s: Space;
  day: string;
  show: (r: Row) => void;
}) {
  const [filter, F] = useState(0),
    [month, M] = useState(""),
    [q, Q] = useState("");
  const all = ledger(s.rows, day);
  const docs = all.filter(({ b }) => b.date.startsWith(month));
  const invoices = docs.filter((x) => x.b.kind === "Facture");
  const quotes = docs.filter((x) => x.b.kind === "Devis");
  const sum = (k: "gross" | "paid" | "left", late = false) =>
    invoices.reduce((n, x) => n + (late && !x.late ? 0 : x[k]), 0);
  const pct = sum("gross") ? Math.round((sum("paid") * 100) / sum("gross")) : 0;
  const cards = [
    ["Facturé TTC", sum("gross"), Receipt],
    ["Encaissé", sum("paid"), CheckCircle2],
    ["Reste dû", sum("left"), Wallet],
    ["En retard", sum("left", true), Clock3],
  ] as const;
  const list = [
    invoices,
    invoices.filter((x) => x.paid),
    invoices.filter((x) => x.left),
    invoices.filter((x) => x.late),
    quotes,
  ][filter].filter(({ r, b }) =>
    [r.name, b.client, b.number]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      <section className="vault">
        <div className="bar">
          <div>
            <small>TRÉSORERIE / {s.currency}</small>
            <h2>Suivi des règlements</h2>
            <p>Soldes actuels par mois d’émission, archives incluses.</p>
          </div>
          <div className="bar">
            <label>
              Mois d’émission
              <input
                type="month"
                value={month}
                onChange={(e) => M(e.target.value)}
              />
            </label>
            <button onClick={() => M("")}>Tout afficher</button>
          </div>
        </div>
        <div className="cash">
          <div
            className="dial"
            style={{
              background:
                "conic-gradient(var(--hot) " + pct + "%,var(--edge) 0)",
            }}
          >
            <strong>{pct} %</strong>
          </div>
          <div>
            <small>TAUX D’ENCAISSEMENT</small>
            <h1>{money(sum("paid"), s.currency)}</h1>
            <small>sur {money(sum("gross"), s.currency)} facturés</small>
          </div>
        </div>
        <div className="tiles">
          {cards.map(([name, value, Icon], i) => (
            <button key={name} aria-pressed={filter === i} onClick={() => F(i)}>
              <Icon size={20} />
              {name}
              <strong>{money(value, s.currency)}</strong>
            </button>
          ))}
        </div>
      </section>
      <section>
        <div className="bar">
          <h2>
            {filter === 4 ? "Devis" : cards[filter][0]} · {list.length}
          </h2>
          <button onClick={() => F(filter === 4 ? 0 : 4)}>
            {filter === 4 ? "Voir les factures" : "Voir les devis"} (
            {filter === 4 ? invoices.length : quotes.length})
          </button>
          <input
            placeholder="Client, dossier, référence…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        {!list.length && (
          <p>
            Aucun résultat. Pour créer un document, ouvre un dossier puis «
            Devis et facture PDF ». Les anciens PDF V5 restent dans
            l’historique.
          </p>
        )}
        {list.map(({ r, b, gross, left, status, late }) => (
          <button
            className="line"
            key={b.kind + b.number}
            onClick={() => show(r)}
          >
            <div className="grow">
              <strong>
                {b.number} · {r.name}
              </strong>
              <small>
                {b.client.split("\n")[0]} · Échéance {b.expires}
                {r.archived ? " · Archivé" : ""}
              </small>
            </div>
            <div className={late ? "late" : ""}>
              {status} · {money(gross, b.currency)}
              {b.kind === "Facture" && (
                <small>Solde {money(left, b.currency)}</small>
              )}
            </div>
            <ArrowUpRight />
          </button>
        ))}
      </section>
    </>
  );
}
export function Register({
  r,
  day,
  convert,
  record,
  pending,
}: {
  r: Row;
  day: string;
  convert: (b: Bill) => void;
  record: (r: Row, text: string) => void;
  pending: boolean;
}) {
  const [error, E] = useState("");
  return (
    <>
      {r.bills?.map((b) => {
        const { gross, left, status } = balance(b, day);
        const invoice = r.bills?.find((x) => x.source === b.number);
        return (
          <section className="slip" key={b.kind + b.number}>
            <strong>
              {b.kind} {b.number} · {money(gross, b.currency)}
            </strong>
            <small>
              {b.source ? "Devis " + b.source + " · " : ""}Échéance {b.expires}
            </small>
            <button onClick={() => download(b).catch((e) => E(String(e)))}>
              Reprendre le PDF
            </button>
            {b.kind === "Devis" ? (
              invoice ? (
                <small>Converti en facture {invoice.number}</small>
              ) : (
                <button className="primary" onClick={() => convert(b)}>
                  Transformer en facture
                </button>
              )
            ) : (
              <>
                <p>
                  {status} · Solde {money(left, b.currency)}
                </p>
                {b.payments?.map((p, i) => (
                  <small key={i}>
                    {p.day} · + {money(p.cents, b.currency)}
                  </small>
                ))}
                {left > 0 && (
                  <form
                    key={left}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget),
                        value = Number(f.get("payment")),
                        date = String(f.get("date"));
                      if (
                        !confirm(
                          "Enregistrer " +
                            money(Math.round(value * 100), b.currency) +
                            " sur " +
                            b.number +
                            " ?",
                        )
                      )
                        return;
                      const updated = pay(b, date, value);
                      record(
                        {
                          ...r,
                          bills: r.bills?.map((x) => (x === b ? updated : x)),
                        },
                        b.number +
                          " · " +
                          money(Math.round(value * 100), b.currency) +
                          " reçu le " +
                          date,
                      );
                    }}
                  >
                    <div className="duo">
                      <label>
                        Versement ({b.currency})
                        <input
                          name="payment"
                          type="number"
                          step=".01"
                          min=".01"
                          max={left / 100}
                          defaultValue={left / 100}
                          required
                        />
                      </label>
                      <label>
                        Reçu le
                        <input
                          name="date"
                          type="date"
                          min={b.date}
                          max={day}
                          defaultValue={day}
                          required
                        />
                      </label>
                    </div>
                    <button disabled={pending} className="primary">
                      Enregistrer le paiement
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
        );
      })}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
