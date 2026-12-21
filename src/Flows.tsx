import { useMemo, useState } from "react";
import {
  Zap,
  ListFilter,
  CalendarPlus,
  Plus,
  Pause,
  Pencil,
  ArrowDown,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import {
  belongs,
  describe,
  evaluate,
  maxBatch,
  rules,
  triggers,
  validFlow,
  type Flow,
} from "./lib/flows";
import { shift, type Space, type Row } from "./lib/model";
const presets = {
  score: ["Prospects prioritaires", "Appeler le prospect", 60],
  idle: ["Réactivation", "Reprendre contact", 30],
  created: ["Accueil des contacts", "Premier échange", 0],
  stage: ["Suivi de projet", "Faire le point", 1],
  late: ["Échéance dépassée", "Revoir le planning", 0],
} as const;
function create(event: Flow["event"], day: string): Flow {
  const [name, action, threshold] = presets[event];
  return {
    id: crypto.randomUUID(),
    enabled: true,
    event,
    name,
    action,
    threshold,
    tag: "",
    delay: 1,
    high: event === "score",
    skipOpen: true,
    since: day,
  };
}
export function Flows({
  s,
  day,
  save,
  show,
  pending,
}: {
  s: Space;
  day: string;
  save: (s: Space, after: () => void) => void;
  show: (r: Row) => void;
  pending: boolean;
}) {
  const [draft, set] = useState<Flow>(),
    [notice, say] = useState(""),
    [focus, select] = useState("");
  const list = useMemo(() => rules(s), [s]);
  const existing = list.find((f) => f.id === draft?.id);
  const next = draft
    ? existing
      ? list.map((f) => (f === existing ? draft : f))
      : [...list, draft]
    : list;
  const valid = draft && validFlow(draft, s);
  const results = useMemo(
    () =>
      evaluate(
        s,
        day,
        next.filter((f) => f.enabled && validFlow(f, s)),
      ),
    [s, day, next],
  );
  const preview = results.find((x) => x.f.id === draft?.id)?.matches || [];
  const tasks = s.rows.filter(
    (r) => r.kind === "Tâches" && r.trigger?.startsWith('["flow",'),
  );
  const history = tasks.filter(
    (r) => !focus || list.some((f) => f.id === focus && belongs(r, f)),
  );
  function patch(changes: Partial<Flow>) {
    if (draft) set({ ...draft, ...changes });
  }
  function persist(workflows: Flow[], message: string) {
    if (pending) return;
    save({ ...s, workflows }, () => {
      set(undefined);
      select("");
      say(message);
    });
  }
  function edit(f: Flow) {
    say("");
    set({ ...f, enabled: true });
  }
  return (
    <div className="flows">
      <div className="flowTop">
        <div>
          <strong>
            Règles actives · {list.filter((f) => f.enabled).length}
          </strong>
          　 Tâches créées · {tasks.length}　 Terminées ·{" "}
          {tasks.filter((r) => r.done).length}
        </div>
        {!draft && (
          <button
            className="primary"
            disabled={pending}
            onClick={() => edit(create("score", day))}
          >
            <Plus />
            Nouvelle règle
          </button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {draft ? (
        <form
          className="flowGrid"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && preview.length <= maxBatch)
              persist(
                next,
                "Règle activée · Tâches créées · " + preview.length,
              );
          }}
        >
          <section>
            <label>
              Nom de la règle
              <input
                required
                maxLength={70}
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <fieldset disabled={pending}>
              <legend>
                <Zap /> Déclencheur
              </legend>
              <label>
                Quand
                <select
                  value={draft.event}
                  onChange={(e) => {
                    const f = create(e.target.value as Flow["event"], day);
                    set({
                      ...f,
                      id: draft.id,
                      name:
                        draft.name === presets[draft.event][0]
                          ? f.name
                          : draft.name,
                    });
                  }}
                >
                  {Object.entries(triggers).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {draft.event === "stage" ? (
                <label>
                  Étape
                  <select
                    value={draft.threshold}
                    onChange={(e) => patch({ threshold: +e.target.value })}
                  >
                    {s.stages.map((x, i) => (
                      <option key={i} value={i}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              ) : ["idle", "score"].includes(draft.event) ? (
                <label>
                  {draft.event === "score"
                    ? "Score minimum"
                    : "Jours sans échange"}
                  <input
                    type="number"
                    required
                    min={draft.event === "score" ? 0 : 1}
                    max={draft.event === "score" ? 100 : 365}
                    value={Number.isNaN(draft.threshold) ? "" : draft.threshold}
                    onChange={(e) =>
                      patch({ threshold: e.target.valueAsNumber })
                    }
                  />
                </label>
              ) : draft.event === "created" ? (
                <small>Depuis le {draft.since}, jour inclus</small>
              ) : null}
            </fieldset>
            <ArrowDown />
            <fieldset disabled={pending}>
              <legend>
                <ListFilter /> Conditions
              </legend>
              <label>
                Étiquette exacte
                <input
                  placeholder="Toutes les étiquettes"
                  maxLength={80}
                  value={draft.tag}
                  onChange={(e) => patch({ tag: e.target.value })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft.skipOpen}
                  onChange={(e) => patch({ skipOpen: e.target.checked })}
                />{" "}
                Sans tâche ouverte
              </label>
            </fieldset>
            <ArrowDown />
            <fieldset disabled={pending}>
              <legend>
                <CalendarPlus /> Créer une tâche
              </legend>
              <label>
                Intitulé
                <input
                  required
                  maxLength={80}
                  value={draft.action}
                  onChange={(e) => patch({ action: e.target.value })}
                />
              </label>
              <label>
                Délai en jours
                <input
                  type="number"
                  required
                  min={0}
                  max={365}
                  value={Number.isNaN(draft.delay) ? "" : draft.delay}
                  onChange={(e) => patch({ delay: e.target.valueAsNumber })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft.high}
                  onChange={(e) => patch({ high: e.target.checked })}
                />{" "}
                Priorité haute
              </label>
            </fieldset>
          </section>
          <section className="flowPreview">
            <h2>Aperçu</h2>
            {valid && (
              <>
                <strong>
                  {preview.length} tâche{preview.length > 1 ? "s" : ""} à créer
                </strong>
                <p>
                  {describe(draft, s)} · Échéance le{" "}
                  {new Date(
                    shift(day, draft.delay) + "T12:00:00",
                  ).toLocaleDateString("fr-FR")}
                </p>
                {preview.length > maxBatch && (
                  <p role="alert">
                    Limite de {maxBatch} tâches. Affinez les conditions.
                  </p>
                )}
                <div className="flowMatches">
                  {preview.slice(0, maxBatch).map(({ row }) => (
                    <div key={row.id}>
                      <b>
                        {draft.action} · {row.name}
                      </b>
                      <small>{row.owner}</small>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="flowTop">
              <button
                type="button"
                disabled={pending}
                onClick={() => set(undefined)}
              >
                Annuler
              </button>
              <button
                className="primary"
                disabled={pending || !valid || preview.length > maxBatch}
              >
                Activer la règle
              </button>
            </div>
          </section>
        </form>
      ) : (
        <>
          <section>
            <h2>Modèles</h2>
            <div className="flowTemplates">
              {(Object.keys(presets) as Flow["event"][]).map((event) => (
                <button
                  key={event}
                  disabled={pending}
                  onClick={() => edit(create(event, day))}
                >
                  <Zap size={18} />
                  <span>
                    <b>{presets[event][0]}</b>
                    <small>{triggers[event]}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
          {!!list.length && (
            <section>
              <h2>Mes règles</h2>
              {list.map((f) => {
                const count = tasks.filter((r) => belongs(r, f)).length;
                const limit =
                  (results.find((x) => x.f.id === f.id)?.matches.length || 0) >
                  maxBatch;
                return (
                  <div key={f.id} className="flowRule">
                    <button
                      onClick={() => select(focus === f.id ? "" : f.id)}
                      aria-pressed={focus === f.id}
                    >
                      <span>
                        <b>{f.name}</b>
                        <small>
                          {describe(f, s)} → {f.action} · J+{f.delay} · {count}{" "}
                          tâche{count > 1 ? "s" : ""}
                        </small>
                      </span>
                    </button>
                    <strong>
                      {limit
                        ? "Limite dépassée"
                        : f.enabled
                          ? "Active"
                          : "En pause"}
                    </strong>
                    <button disabled={pending} onClick={() => edit(f)}>
                      <Pencil size={15} />
                      {f.enabled ? "Modifier" : "Réactiver"}
                    </button>
                    {f.enabled ? (
                      <button
                        disabled={pending}
                        onClick={() =>
                          persist(
                            list.map((x) =>
                              x === f ? { ...x, enabled: false } : x,
                            ),
                            "Règle en pause",
                          )
                        }
                      >
                        <Pause size={15} />
                        Suspendre
                      </button>
                    ) : (
                      <button
                        aria-label={"Supprimer " + f.name}
                        disabled={pending}
                        onClick={() => {
                          if (
                            confirm(
                              "Supprimer cette règle ? Les tâches créées seront conservées.",
                            )
                          )
                            persist(
                              list.filter((x) => x !== f),
                              "Règle supprimée",
                            );
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}
          <section>
            <div className="flowTop">
              <h2>Historique des tâches</h2>
              {focus && (
                <button onClick={() => select("")}>Toutes les règles</button>
              )}
            </div>
            {!history.length && <small>Aucune exécution</small>}
            {history.slice(0, 100).map((r) => (
              <button key={r.id} className="flowTask" onClick={() => show(r)}>
                <CheckCircle2 size={18} />
                <span>
                  {r.name}
                  <small>
                    {r.created} · {r.owner} ·{" "}
                    {r.archived ? "Archivée" : r.done ? "Terminée" : "En cours"}
                  </small>
                </span>
              </button>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
