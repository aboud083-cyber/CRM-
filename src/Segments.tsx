import { useState } from "react";
import { Bookmark, CalendarPlus, Trash2 } from "lucide-react";
export type View = {
  search: string;
  owner: string;
  segment: string;
  sort: string;
};
type Saved = View & { name: string };
const choices = [
  ["all", "Tous"],
  ["hot", "Chauds"],
  ["idle", "Inactifs"],
  ["free", "À relancer"],
  ["blocked", "Opposition"],
];
function load(key: string): Saved[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data)
      ? data.filter(
          (v) =>
            v &&
            ["search", "owner", "sort", "segment", "name"].every(
              (k) => typeof v[k] === "string",
            ),
        )
      : [];
  } catch {
    return [];
  }
}
export function Segments({
  storage,
  view,
  apply,
  count,
  day,
  chosen,
  select,
  plan,
  pending,
  write,
  eligible,
}: {
  storage: string;
  view: View;
  apply: (v: View) => void;
  count: number;
  day: string;
  chosen: number;
  select: (all: boolean) => void;
  plan: (due: string) => void;
  pending: boolean;
  write: boolean;
  eligible: number;
}) {
  const [saved, set] = useState(() => load(storage)),
    [name, N] = useState(""),
    [naming, open] = useState(false),
    [due, D] = useState(day),
    [error, E] = useState("");
  function persist(next: Saved[]) {
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      set(next);
      open(false);
      N("");
      E("");
    } catch {
      E("Stockage du navigateur indisponible.");
    }
  }
  return (
    <div className="segments">
      <div className="segmentRow">
        {choices.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={view.segment === key}
            onClick={() => apply({ ...view, segment: key })}
          >
            {label}
          </button>
        ))}
        <strong aria-live="polite">
          {count} contact{count > 1 ? "s" : ""}
        </strong>
        <select
          aria-label="Trier les contacts"
          value={view.sort}
          onChange={(e) => apply({ ...view, sort: e.target.value })}
        >
          <option value="">Ordre initial</option>
          <option value="score">Score décroissant</option>
          <option value="last">Échange le plus ancien</option>
          <option value="name">Nom A–Z</option>
        </select>
        <button onClick={() => open(!naming)}>
          <Bookmark size={16} />
          Enregistrer la vue
        </button>
      </div>
      {naming && (
        <form
          className="segmentRow"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            if (
              saved.some(
                (x) => x.name.toLowerCase() === name.trim().toLowerCase(),
              )
            )
              return E("Ce nom existe déjà.");
            persist([...saved, { ...view, name: name.trim() }]);
          }}
        >
          <input
            required
            autoFocus
            maxLength={40}
            placeholder="Nom de la vue"
            value={name}
            onChange={(e) => N(e.target.value)}
          />
          <button className="primary">Sauvegarder</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {!!saved.length && (
        <div className="segmentRow">
          {saved.map((x) => (
            <span className="savedView" key={x.name}>
              <button onClick={() => apply(x)}>{x.name}</button>
              <button
                aria-label={"Supprimer la vue " + x.name}
                onClick={() => persist(saved.filter((v) => v !== x))}
              >
                <Trash2 size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      {write && !!eligible && (
        <div className="segmentRow batch">
          <button disabled={pending} onClick={() => select(!chosen)}>
            {chosen
              ? "Désélectionner"
              : "Sélectionner les contacts disponibles (" + eligible + ")"}
          </button>
          {chosen > 0 && (
            <>
              <input
                aria-label="Date des relances"
                type="date"
                min={day}
                value={due}
                onChange={(e) => D(e.target.value)}
              />
              <button
                className="primary"
                disabled={pending || due < day || due.length !== 10}
                onClick={() => plan(due)}
              >
                <CalendarPlus size={16} />
                Créer {chosen} tâche{chosen > 1 ? "s" : ""} de relance
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
