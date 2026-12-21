import { Marketing } from "./Marketing";
import { Customer, Support } from "./Client";
import { statusOf } from "./lib/client";
import { Gantt, Work } from "./Planning";
import { duration, seconds, groupTasks } from "./lib/planning";
import { Feedback } from "./Owner";
import { Activity, Reach, Prospects, Intelligence } from "./Growth";
import { Attachments } from "./Attachments";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Radar, History, ChartSpline, PanelLeft } from "lucide-react";
import {
  TeamPage,
  Branding,
  displayTeam,
  encodeTeam,
  roles,
  type Team,
  type Request,
} from "./Team";
import { Documents, Compose, Messages, type Remote } from "./Tools";
import { Finance } from "./Finance";
import { Wallet, Mail, UsersRound } from "lucide-react";
import {
  ListFilter,
  Bell,
  Headphones,
  Megaphone,
  Workflow,
} from "lucide-react";
import { Pilot, Brief, Inbox } from "./Pilot";
import { Flows } from "./Flows";
import { runFlows } from "./lib/flows";
import { notices, restricted } from "./lib/pilot";
import { Segments } from "./Segments";
import { contactIndex, segmentRows } from "./lib/segments";
import { useMemo, useRef } from "react";
import { Analytics, Calendar } from "./Views";
import { matchOrganizations } from "./lib/model";
import Horizon from "./Horizon";
import { Focus, ArrowRight, Sun, Moon } from "lucide-react";
import { useState, useEffect, type FormEvent } from "react";
import {
  Orbit,
  LayoutDashboard,
  Users,
  Building2,
  Folder,
  SquareCheckBig,
  Settings,
  Plus,
  Clock3,
  CalendarDays,
  ArrowUpRight,
  Search,
  X,
  Check,
  ChevronRight,
  Menu,
  Download,
  Upload,
  ChevronDown,
  ChartNoAxesColumn,
} from "lucide-react";
import Papa from "papaparse";
import {
  blank,
  templates,
  today,
  summary,
  type Row,
  type Space,
  type Kind,
} from "./lib/model";
const kinds: Kind[] = ["Contacts", "Organisations", "Dossiers", "Tâches"];
const singular = ["contact", "organisation", "projet", "tâche"];
const pages = [
  "Aujourd’hui",
  ...kinds.map((k) => (k === "Dossiers" ? "Projets" : k)),
  "Paramètres",
  "Calendrier",
  "Performance",
  "Suivi",
  "Notifications",
  "Équipes",
  "Messagerie",
  "Finances",
  "Prospection",
  "Pilotage",
  "Activité",
  "Automatisations",
  "Tickets",
  "Marketing",
];
const icons = [
  LayoutDashboard,
  Users,
  Building2,
  Folder,
  SquareCheckBig,
  Settings,
  CalendarDays,
  ChartNoAxesColumn,
  ListFilter,
  Bell,
  UsersRound,
  Mail,
  Wallet,
  Radar,
  ChartSpline,
  History,
  Workflow,
  Headphones,
  Megaphone,
];
const date = (d: string, full = false) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", {
    timeZone: "UTC",
    day: "numeric",
    month: full ? "long" : "short",
    ...(full ? { weekday: "long", year: "numeric" } : {}),
  });
const id = () => crypto.randomUUID();
const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
export default function App({
  openOwner,
  account,
  labels,
  accountLabel,
  db,
  spaces,
  remote,
  request,
  user,
  save,
  logout,
}: {
  openOwner?: () => void;
  account: () => void;
  labels: string[];
  accountLabel: string;
  db?: SupabaseClient;
  remote?: Remote;
  request?: Request;
  user?: string;
  spaces: Space[];
  save: (v: Space[]) => Promise<void>;
  logout?: () => void;
}) {
  const personalKey = (key: string) => (user ? key + ":" + user : key);
  const [compact, collapse] = useState(
    (localStorage.getItem(personalKey("sawda-compact")) ??
      localStorage.getItem("voltane-compact")) === "1",
  );
  const [hidden, hide] = useState(
    (
      (localStorage.getItem(personalKey("sawda-widgets")) ??
        localStorage.getItem("voltane-widgets")) ||
      ""
    ).split(","),
  );
  const [index, I] = useState(0),
    [page, P] = useState(0),
    [filter, F] = useState(""),
    [search, Q] = useState(""),
    [edit, E] = useState<Row>(),
    [detail, V] = useState(""),
    [menu, B] = useState(false),
    [modal, A] = useState(""),
    [error, H] = useState(""),
    [pending, W] = useState(false),
    [board, K] = useState(false),
    [gantt, timeline] = useState(false),
    [owner, O] = useState(""),
    [stage, G] = useState(""),
    [csv, C] = useState<string[][]>([]),
    [report, J] = useState(""),
    [tick, T] = useState(0);
  const [sending, lock] = useState(false);
  const [team, setTeam] = useState<Team>();
  const [seenTeam, mark] = useState<string[]>([]);
  const role = team?.role ?? "admin",
    developer = role === "developer",
    admin = role === "admin",
    write = role !== "reader",
    manage = admin || role === "manager";
  const self = team?.members.find((m) => m.id === user)?.email ?? "Moi";
  const s = useMemo(
      () => (team ? displayTeam(team) : spaces[index]),
      [team, spaces, index],
    ),
    d = today(s.zone),
    { rows, tasks, open, overdue, due, missing, ranked } = useMemo(
      () => summary(s, d),
      [s, d],
    );
  useEffect(() => {
    const timer = setInterval(() => T(tick + 1), 60000);
    return () => clearInterval(timer);
  }, [tick]);
  useEffect(() => {
    if (!team || !request) return;
    let valid = true;
    const check = async () => {
      try {
        const list = (await request("list", {})) as {
          teams: { id: string; role: string; rev: number }[];
        };
        if (
          valid &&
          !list.teams.some((t) => t.id === team.id && t.role === team.role)
        ) {
          setTeam(undefined);
          mark([]);
          go(10);
          H("Accès modifié. Rouvrez l’équipe.");
        } else if (
          valid &&
          list.teams.find((t) => t.id === team.id)?.rev !== team.rev
        ) {
          if (
            !pending &&
            !edit &&
            !detail &&
            !modal &&
            !sending &&
            page !== 5 &&
            page !== 10
          ) {
            const next = (await request("load", { team: team.id })) as Team;
            if (valid && next.role === team.role) {
              setTeam(next);
              H("");
            }
          } else H("Modifications en attente de synchronisation.");
        }
      } catch {
        if (valid) H("Vérification de l’accès impossible. Actualisez la page.");
      }
    };
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      valid = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [team, request, pending, edit, detail, modal, sending, page]);
  const childrenByProject = useMemo(() => groupTasks(rows), [rows]);
  const lookup = useMemo(() => new Map(s.rows.map((r) => [r.id, r])), [s]);
  const by = (key?: string) => (key ? lookup.get(key) : undefined);
  const active = by(detail);
  const kind = kinds[page - 1];
  const editing = edit && kinds.indexOf(edit.kind);
  const projectOnly = developer && active?.kind === "Dossiers";
  const [settings, settingsTab] = useState("personal");
  function close() {
    E(undefined);
    V("");
    A("");
    H("");
    C([]);
  }
  function go(p: number, f = "") {
    if (p !== 3 || f) {
      timeline(false);
      K(false);
    }
    resetList();
    segmentTo("all");
    sortTo("");
    close();
    if (p === 5) settingsTab("personal");
    P(p);
    F(f);
    Q("");
    B(false);
    O("");
    G("");
    J("");
  }
  function add(k: Kind, link?: string, appointment?: string, ticket = false) {
    if (!write || (developer && k !== "Tâches")) return;
    close();
    E({
      id: id(),
      kind: k,
      name: "",
      owner: ticket && link ? by(link)?.owner || self : self,
      ticket: ticket ? "Nouveau" : undefined,
      created: d,
      link,
      history: [],
      stage: k === "Dossiers" ? 0 : undefined,
      due: k === "Tâches" ? appointment || d : undefined,
      time: appointment ? "09:00" : undefined,
    });
  }
  async function commit(next: Space, after = close, newSpace = false) {
    if (pending || !write) return;
    if (manage) next = runFlows(next, today(next.zone));
    W(true);
    H("");
    try {
      if (team && request) {
        const result = (await request("save", {
          team: team.id,
          rev: team.rev,
          doc: encodeTeam(team, next),
        })) as Team;
        setTeam(result);
      } else
        await save(
          newSpace
            ? [...spaces, next]
            : spaces.map((v, i) => (i === index ? next : v)),
        );
      after();
    } catch (e) {
      H(String(e));
    } finally {
      W(false);
    }
  }
  function update(
    row: Row,
    text: string,
    type = "Modification",
    subject?: string,
  ) {
    const old = by(row.id),
      moved = row.kind === "Dossiers" && old?.stage !== row.stage;
    if (row.kind === "Dossiers") {
      const won = row.stage === s.stages.length - 2;
      row = {
        ...row,
        lostOn:
          row.stage === s.stages.length - 1
            ? row.lostOn || (moved ? d : undefined)
            : undefined,
        wonOn: won ? row.wonOn || (moved ? d : undefined) : undefined,
      };
    }
    const changes = old
      ? (
          [
            ["name", "Nom"],
            ["owner", "Responsable"],
            ["stage", "Étape"],
            ["amount", "Montant"],
            ["start", "Début"],
            ["due", "Échéance"],
            ["time", "Heure"],
            ["email", "E-mail"],
            ["phone", "Téléphone"],
            ["done", "Terminée"],
            ["archived", "Archivée"],
            ["blocked", "Opposition"],
            ["tag", "Étiquette"],
            ["link", "Association"],
            ["high", "Priorité"],
          ] as const
        )
          .filter(([k]) => String(old[k] ?? "") !== String(row[k] ?? ""))
          .map(
            ([k, label]) =>
              label +
              " · " +
              String(old[k] ?? "—") +
              " → " +
              String(row[k] ?? "—"),
          )
      : [];
    if (changes.length) text += " · " + changes.join(" / ");
    const event = {
      actor: self,
      type,
      ...(subject ? { subject } : {}),
      text: moved ? text + " · " + s.stages[row.stage!] : text,
      date:
        d + " " + new Date().toLocaleTimeString("fr-FR", { timeZone: s.zone }),
    };
    const next = { ...row, history: [event, ...row.history] };
    const list = old
      ? s.rows.map((r) => (r.id === row.id ? next : r))
      : [next, ...s.rows];
    if (moved && s.rule && row.stage! < s.stages.length - 2)
      list.unshift({
        id: id(),
        kind: "Tâches",
        name: restricted(row, by) ? "Revue interne · " + row.name : s.rule,
        owner: row.owner,
        link: row.id,
        created: d,
        due: d,
        history: [],
      });
    return commit({ ...s, rows: list });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      v = (n: string) => String(form.get(n) || "").trim();
    if (!v("name")) return H("Le nom est obligatoire.");
    if (modal === "space")
      return commit(
        blank(v("name"), v("model") as keyof typeof templates),
        () => {
          I(spaces.length);
          go(0);
        },
        true,
      );
    if (edit) {
      const r = {
        ...edit,
        name: v("name"),
        owner: team && !manage ? self : v("owner") || self,
        tag: v("tag"),
        email: v("email"),
        phone: v("phone"),
        blocked: !!v("blocked"),
        high: !!v("high"),
        start: v("start") || undefined,
        due: v("due"),
        time: v("time") || undefined,
        wonOn: v("wonOn") || undefined,
        link: v("link"),
        amount: v("amount") ? Number(v("amount")) : undefined,
        stage: editing === 2 ? Number(v("stage")) : undefined,
      };
      if (
        r.time &&
        r.due &&
        !r.done &&
        rows.some(
          (x) =>
            x.id !== r.id &&
            !x.done &&
            x.owner === r.owner &&
            x.due === r.due &&
            x.time === r.time,
        ) &&
        !confirm(
          "Un autre rendez-vous est prévu à cette heure pour ce responsable. Continuer ?",
        )
      )
        return;
      if (r.start && r.due && r.start > r.due)
        return H("La date de début doit précéder ou égaler l’échéance.");
      if (r.time && !r.due) return H("Date du rendez-vous requise.");
      if (r.ticket && (!r.link || !r.due))
        return H("Client ou projet et échéance requis.");
      if (r.ticket && !by(r.id))
        return update(r, v("description") || "Ticket ouvert", "Ticket");
      return update(r, by(r.id) ? "Fiche modifiée" : "Création");
    }
    const stages = s.stages.map((_, i) => v("stage" + i));
    if (stages.includes("") || new Set(stages).size !== stages.length)
      return H("Chaque étape doit avoir un nom distinct.");
    commit(
      {
        ...s,
        stages,
        name: v("name"),
        brand: { accent: v("accent"), logo: v("logo") },
        zone: v("zone"),
        currency: v("currency") || s.currency,
        rule: v("rule"),
        idleDays: Number(v("idleDays")),
        bigDeal: Number(v("bigDeal")),
        overdueRule: !!v("overdueRule"),
        weights: s.weights.map((_, i) => Number(v("w" + i))),
      },
      () => go(0),
    );
  }
  const groups: Record<string, Row[]> = {
    "En retard": overdue,
    "Pour aujourd’hui": due,
    "Sans prochaine action": missing,
    "Projets ouverts": open,
    "À traiter": [...overdue, ...due],
    Archives: s.rows.filter((r) => r.kind === kind && r.archived),
  };
  const [limit, L] = useState(50);
  const [segment, segmentTo] = useState("all"),
    [sort, sortTo] = useState(""),
    [selected, pick] = useState<string[]>([]);
  function resetList() {
    L(50);
    pick([]);
    J("");
  }
  const contacts = page === 1 && !filter;
  const indexKey = personalKey(
    "sawda-views:" + (team?.id ?? index) + ":" + role,
  );
  const scores = useMemo(
    () =>
      contacts
        ? contactIndex(s, d, lookup)
        : (new Map() as ReturnType<typeof contactIndex>),
    [contacts, s, d, lookup],
  );
  const searchable = useMemo(
    () =>
      new Map(
        s.rows.map((r) => [
          r.id,
          norm(
            [
              r.name,
              r.email,
              r.phone,
              r.tag,
              r.owner,
              lookup.get(r.link || "")?.name,
            ].join(" "),
          ),
        ]),
      ),
    [s, lookup],
  );
  const term = norm(search.trim());
  const filtered = (filter ? groups[filter] : rows).filter(
    (r) =>
      (filter || r.kind === kind) &&
      (!owner || r.owner === owner) &&
      (!stage || String(r.stage) === stage) &&
      (!term || searchable.get(r.id)?.includes(term)),
  );
  const visible = contacts
    ? segmentRows(filtered, scores, segment, sort)
    : filtered;
  const available =
    write && contacts
      ? visible.slice(0, limit).filter((r) => scores.get(r.id)?.eligible)
      : [];
  const selectable = new Set(available.map((r) => r.id));
  const chosen = available.filter((r) => selected.includes(r.id));
  function plan(due: string) {
    if (pending || !chosen.length || !write || due < d) return;
    const followups = chosen.map((r): Row => ({
      id: id(),
      kind: "Tâches",
      name: "Relancer · " + r.name,
      owner: r.owner,
      link: r.id,
      created: d,
      due,
      history: [
        { date: d, type: "Création", text: "Relance planifiée", actor: self },
      ],
    }));
    void commit({ ...s, rows: [...followups, ...s.rows] }, () => {
      pick([]);
      J(
        chosen.length +
          " relance" +
          (chosen.length > 1 ? "s planifiées" : " planifiée"),
      );
    });
  }
  function show(r: Row) {
    close();
    V(r.id);
  }
  const pressedCard = useRef<string | null>(null);
  function line(r: Row, list = false) {
    const score = list === true && contacts ? scores.get(r.id) : undefined;
    const parent = by(r.link),
      task = r.kind === "Tâches";
    return (
      <div
        key={r.id}
        className="line"
        draggable={
          !developer && write && page === 3 && board && !pending && !r.archived
        }
        onPointerDown={() => {
          pressedCard.current = r.id;
        }}
        onDragStart={(e) => {
          e.dataTransfer.setData(
            "application/x-sawda",
            pressedCard.current ?? r.id,
          );
          e.dataTransfer.effectAllowed = "move";
        }}
      >
        {score && selectable.has(r.id) && (
          <input
            type="checkbox"
            disabled={
              pending || (chosen.length >= 50 && !selected.includes(r.id))
            }
            title="50 contacts maximum par lot"
            aria-label={"Sélectionner " + r.name}
            checked={selected.includes(r.id)}
            onChange={(e) =>
              pick(
                e.target.checked
                  ? [...selected, r.id]
                  : selected.filter((x) => x !== r.id),
              )
            }
          />
        )}
        {task ? (
          <button
            disabled={!write || pending}
            aria-label={(r.done ? "Rouvrir " : "Terminer ") + r.name}
            className="box"
            onClick={() =>
              update({ ...r, done: !r.done }, r.done ? "Rouverte" : "Terminée")
            }
          >
            {r.done && <Check size={16} />}
          </button>
        ) : (
          <span className="avatar">{r.name[0]}</span>
        )}
        <button className="grow" onClick={() => show(r)}>
          <strong>{r.name}</strong>
          {score && (
            <small className="leadMeta">
              {score.blocked
                ? "Opposition"
                : score.heat +
                  " · " +
                  score.score +
                  "/100" +
                  (score.scheduled ? " · Tâche ouverte" : "")}
            </small>
          )}
          <small>
            {[
              r.ticket ? "Ticket · " + statusOf(r) : null,
              r.time,
              r.kind === "Dossiers"
                ? (childrenByProject.get(r.id) || []).filter((t) => t.done)
                    .length +
                  "/" +
                  (childrenByProject.get(r.id) || []).length +
                  " tâches terminées"
                : null,
              parent?.name,
              by(parent?.link)?.name,
              r.amount != null ? r.amount + " " + s.currency : null,
              r.email,
              r.tag === parent?.name ? null : r.tag,
              r.owner,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
        {r.stage != null && (
          <select
            aria-label="Étape"
            value={r.stage}
            disabled={!write || developer || pending}
            onChange={(e) =>
              update({ ...r, stage: +e.target.value }, "Étape modifiée")
            }
          >
            {options}
          </select>
        )}
        {r.done ? (
          <em>Terminée</em>
        ) : (
          r.due && (
            <em className={r.due < d ? "late" : ""}>
              {r.due === d ? "Aujourd’hui" : date(r.due)}
            </em>
          )
        )}
        <button aria-label="Ouvrir" onClick={() => show(r)}>
          <ChevronRight size={16} />
        </button>
      </div>
    );
  }
  const options = s.stages.map((x, i) => (
    <option key={i} value={i}>
      {x}
    </option>
  ));
  const empty = <p>Aucun élément à afficher.</p>;
  const directory = manage && (page === 1 || page === 2);
  function exportCSV() {
    const csv = Papa.unparse(
      [
        ["Nom", "Email", "Téléphone", "Étiquette"],
        ...visible.map((r) => [r.name, r.email, r.phone, r.tag]),
      ],
      { escapeFormulae: true },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", csv], { type: "text/csv" }),
    );
    a.download = kind + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const imported: Row[] = [];
  const seen = new Set(
    csv.length
      ? s.rows
          .filter((r) => r.kind === kind)
          .map((r) => norm(r.email || r.name))
      : [],
  );
  const results = csv
    .slice(1)
    .map(([name, email, phone, tag], resultsIndex) => {
      if (
        csv[resultsIndex + 1].length !== 4 ||
        !name?.trim() ||
        (email && !/^\S+@\S+\.\S+$/.test(email))
      )
        return "Invalide";
      const key = norm((email || name).trim());
      if (seen.has(key)) return "Doublon potentiel ignoré";
      seen.add(key);
      imported.push({
        id: id(),
        name: name.trim(),
        email: email?.trim(),
        phone,
        tag,
        kind,
        created: d,
        owner: self,
        history: [],
      });
      return "À importer";
    });
  const blocked = (r: Row) => restricted(r, by);
  const [query, setQuery] = useState("");
  const [light, setLight] = useState(
    localStorage.getItem(personalKey("theme")) === "day",
  );
  useEffect(() => {
    document.body.classList.toggle("day", light);
    localStorage.setItem(personalKey("theme"), light ? "day" : "night");
  }, [light, user]);
  function finder() {
    setQuery("");
    A("find");
    B(false);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!document.querySelector("dialog")) finder();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const queue = [...overdue, ...due];
  const finished = rows.filter(
    (r) =>
      r.kind === "Tâches" &&
      r.done &&
      r.history.some((h) => h.date.startsWith(d) && h.text === "Terminée"),
  ).length;
  const hits: Row[] = [];
  if (modal === "find") {
    const phrase = norm(query.trim());
    for (const r of rows) {
      if (searchable.get(r.id)?.includes(phrase)) hits.push(r);
      if (hits.length === 8) break;
    }
  }
  const matches = useMemo(
    () => (manage && page === 1 ? matchOrganizations(s.rows, d) : null),
    [manage, page, s, d],
  );
  const upload =
    modal === "csv" ? matchOrganizations([...imported, ...s.rows], d) : null;
  const popup = !!(edit || active || modal);
  const clock = new Date().toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: s.zone,
  });
  const alerts = [
    ...useMemo(
      () => notices(team ? { ...s, seenAlerts: seenTeam } : s, d, clock),
      [team, s, seenTeam, d, clock],
    ),
  ];
  if (team && user)
    for (const r of rows)
      for (const event of r.history) {
        if (
          event.type !== "Commentaire" ||
          !event.eventId ||
          event.actor === self ||
          !(
            event.mention === user ||
            (manage && event.mention === "management")
          )
        )
          continue;
        const key = JSON.stringify([r.id, event.eventId]);
        alerts.unshift({
          key,
          r,
          late: false,
          read: seenTeam.includes(key),
          label: "Mention · " + (event.actor || "Équipe"),
        });
      }
  const unread = alerts.filter((a) => !a.read).length;
  useEffect(() => {
    if (
      !pending &&
      !popup &&
      !error &&
      manage &&
      page !== 10 &&
      (s.overdueRule || s.idleDays || s.workflows?.length)
    ) {
      const next = runFlows(s, d);
      if (next !== s) void commit(next, () => {});
    }
  }, [s, d, pending, popup, error, manage, page]);
  useEffect(() => {
    if (popup) {
      const el = document.querySelector("dialog");
      el?.showModal();
      return () => el?.close();
    }
  }, [popup]);
  return (
    <div
      className={compact ? "compact" : ""}
      data-accent={s.brand?.accent}
      data-role={role}
    >
      <aside className={menu ? "shown" : ""}>
        <h2>
          <Orbit /> sawda CRM
        </h2>
        {s.brand?.logo?.startsWith("data:image/png;base64,") && (
          <img
            className="company"
            alt="Logo de l’entreprise"
            src={s.brand.logo}
          />
        )}
        {team ? (
          <button
            className="switch"
            onClick={() => {
              if (developer) {
                setTeam(undefined);
                mark([]);
                go(0);
              } else go(10);
            }}
            title={developer ? "Retour à mes espaces privés" : undefined}
          >
            <UsersRound />
            <span className="grow">
              {s.name}
              <small>{roles[role]}</small>
            </span>
            <ChevronDown />
          </button>
        ) : (
          <label className="switch">
            <Building2 />
            <select
              disabled={pending}
              aria-label="Espace"
              value={index}
              onChange={(e) => {
                if (e.target.value === "new") {
                  A("space");
                  B(false);
                } else {
                  I(+e.target.value);
                  go(0);
                }
              }}
            >
              {spaces.map((x, i) => (
                <option key={i} value={i}>
                  {x.name}
                </option>
              ))}
              <option value="new">+ Nouvel espace</option>
            </select>
            <ChevronDown size={16} />
          </label>
        )}
        <nav>
          {[0, 3, 4, 6, 8, 13, 18, 1, 2, 11, 17, 16, 7, 14, 12, 10, 15, 5]
            .filter(
              (i) =>
                (!developer || [0, 3, 4, 6, 5].includes(i)) &&
                (![7, 12, 14].includes(i) || manage) &&
                (![16, 18].includes(i) || admin) &&
                (i !== 8 || write),
            )
            .map((i) => {
              const p = labels[i] || pages[i];
              const Icon = icons[i];
              return (
                <button
                  key={p}
                  title={p}
                  aria-label={p}
                  className={page === i ? "current" : ""}
                  data-group={[13, 7, 10].includes(i) || undefined}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {p}
                  {i === 4 && <b>{tasks.length}</b>}
                </button>
              );
            })}
        </nav>
        <footer>
          {logout ? (
            <button onClick={logout}>Déconnexion</button>
          ) : (
            <>
              <span className="avatar">AD</span>
              <div>
                Alex Dubois<small>Démo</small>
              </div>
            </>
          )}
        </footer>
      </aside>
      <main>
        <header>
          <button
            className="collapse"
            aria-label="Réduire le menu"
            aria-pressed={compact}
            onClick={() => {
              localStorage.setItem(
                personalKey("sawda-compact"),
                compact ? "0" : "1",
              );
              collapse(!compact);
            }}
          >
            <PanelLeft />
          </button>
          <button aria-label="Menu" className="mobile" onClick={() => B(!menu)}>
            <Menu />
          </button>
          <div className="grow">
            <h1>{labels[page] || pages[page]}</h1>
            <small>{page === 0 ? date(d, true) : s.name}</small>
          </div>
          <button
            className="bell"
            aria-label="Notifications"
            onClick={() => go(9)}
          >
            <Bell />
            {unread > 0 && <b>{unread}</b>}
          </button>
          <button
            className="finder"
            aria-label="Recherche globale"
            onClick={finder}
          >
            <Search />
            <span>Rechercher…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            aria-label="Changer de thème"
            onClick={() => setLight(!light)}
          >
            {light ? <Moon /> : <Sun />}
          </button>
          {write && page < 5 && (!developer || page === 4) && (
            <button className="primary" onClick={() => add(kind || "Contacts")}>
              <Plus />
              Ajouter {page === 2 || page === 4 ? "une" : "un"}{" "}
              {singular[page - 1] || "contact"}
            </button>
          )}
        </header>
        {team && request && !popup && (
          <div className="teamSync">
            <button
              disabled={pending}
              onClick={async () => {
                if (!request || pending) return;
                W(true);
                try {
                  const next = (await request("load", {
                    team: team.id,
                  })) as Team;
                  if (next.role !== team.role) go(0);
                  setTeam(next);
                  H("");
                } catch {
                  H("Actualisation impossible.");
                } finally {
                  W(false);
                }
              }}
            >
              Actualiser l’espace
            </button>
          </div>
        )}
        {!popup && error && <p role="alert">{error}</p>}
        {page === 0 ? (
          <>
            <details className="customize">
              <summary>Affichage</summary>
              <div className="switches">
                {["Accueil", "Indicateurs", "Actions et priorités"].map((x) => (
                  <label key={x}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(x)}
                      onChange={() => {
                        const next = hidden.includes(x)
                          ? hidden.filter((t) => t !== x)
                          : [...hidden, x];
                        hide(next);
                        localStorage.setItem(
                          personalKey("sawda-widgets"),
                          next.join(","),
                        );
                      }}
                    />
                    {x}
                  </label>
                ))}
              </div>
            </details>
            <div className="hero" hidden={hidden.includes("Accueil")}>
              <Horizon />
              <div className="track">
                <div
                  style={{
                    width:
                      (100 * finished) / (finished + queue.length || 1) + "%",
                  }}
                />
              </div>
              <div className="intro">
                <div className="eyebrow">
                  <span /> {finished} / {finished + queue.length} actions
                  terminées
                </div>
                <h2>Ma journée</h2>
                {queue.length ? (
                  <button onClick={() => show(queue[0])}>
                    <Focus /> {finished ? "Continuer" : "Commencer"}{" "}
                    <ArrowRight />
                  </button>
                ) : (
                  <button disabled={!write} onClick={() => add("Tâches")}>
                    <Plus />
                    Nouvelle tâche
                  </button>
                )}
              </div>
            </div>
            <div className="metrics" hidden={hidden.includes("Indicateurs")}>
              {Object.entries(groups)
                .slice(0, 4)
                .map(([label, list], i) => {
                  const Icon = [
                    Clock3,
                    CalendarDays,
                    Folder,
                    ChartNoAxesColumn,
                  ][i];
                  return (
                    <button
                      key={label}
                      onClick={() => go(i < 2 ? 4 : 3, label)}
                    >
                      <span>
                        <Icon />
                      </span>
                      <ArrowUpRight />
                      <strong>{list.length}</strong>
                      {label}
                    </button>
                  );
                })}
            </div>
            <div
              className="dashboard"
              hidden={hidden.includes("Actions et priorités")}
            >
              <section>
                <div className="bar">
                  <h2>
                    À traiter <b>{queue.length}</b>
                  </h2>
                  <button onClick={() => go(4, "À traiter")}>
                    Voir tout <ChevronRight />
                  </button>
                </div>
                {[overdue, due].map((group, i) =>
                  group.length ? (
                    <div key={i}>
                      <h3>
                        {i ? "Aujourd’hui" : "En retard"} · {group.length}
                      </h3>
                      {group.slice(0, 5).map((r) => line(r))}
                    </div>
                  ) : null,
                )}
                {!due.length && !overdue.length && empty}
                <button
                  disabled={!write}
                  className="link"
                  onClick={() => add("Tâches")}
                >
                  <Plus />
                  Ajouter une tâche
                </button>
              </section>
              <section>
                <div className="bar">
                  <h2>Projets prioritaires</h2>
                  <button aria-label="Tous les projets" onClick={() => go(3)}>
                    <ArrowUpRight />
                  </button>
                </div>
                {ranked.slice(0, 5).map(({ r, score, reasons }) => (
                  <button
                    key={r.id}
                    className="line rank"
                    onClick={() => show(r)}
                  >
                    <span
                      className={
                        "score " +
                        (score >= 60 ? "late" : score >= 30 ? "medium" : "")
                      }
                    >
                      <svg aria-hidden="true" viewBox="0 0 40 40">
                        <circle
                          cx="20"
                          cy="20"
                          r="18"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          pathLength="100"
                          strokeDasharray={score + " 100"}
                        />
                      </svg>
                      {score}
                    </span>
                    <div className="grow">
                      <strong>{r.name}</strong>
                      <small>{by(r.link)?.name || r.owner}</small>
                      <small>{reasons[0] || "Priorité faible"}</small>
                    </div>
                    <ChevronRight />
                  </button>
                ))}
                {!open.length && empty}
              </section>
            </div>
          </>
        ) : page === 13 ? (
          <Prospects s={s} day={d} show={show} />
        ) : page === 18 && admin ? (
          <Marketing
            key={team?.id || index}
            db={db}
            workspace={team ? "team:" + team.id : "private:" + index}
            s={s}
            day={d}
            self={self}
            save={commit}
            pending={pending}
            show={show}
          />
        ) : page === 17 && !developer ? (
          <Support
            key={team?.id || index}
            s={s}
            day={d}
            show={show}
            pending={pending}
            write={write}
            add={() => add("Tâches", undefined, undefined, true)}
            change={update}
          />
        ) : page === 14 && manage ? (
          <Intelligence
            show={show}
            s={s}
            day={d}
            admin={admin}
            save={(next) => commit(next)}
          />
        ) : page === 16 && admin ? (
          <Flows
            key={team?.id || index}
            s={s}
            day={d}
            save={commit}
            show={show}
            pending={pending}
          />
        ) : page === 15 ? (
          <Activity s={s} day={d} admin={admin} show={show} />
        ) : page === 12 && manage ? (
          <Finance key={team?.id || index} s={s} day={d} show={show} />
        ) : page === 11 ? (
          <Messages rows={rows} show={show} />
        ) : page === 10 ? (
          <TeamPage
            key={team?.id || "private"}
            team={team}
            request={request}
            s={s}
            user={user}
            change={(next) => {
              setTeam(next);
              mark([]);
              go(next?.role === "developer" ? 3 : 10);
              K(false);
            }}
          />
        ) : page === 8 ? (
          <Pilot s={s} day={d} key={index} show={show} />
        ) : page === 9 ? (
          <Inbox
            alerts={alerts}
            pending={pending}
            show={show}
            mark={(seenAlerts) =>
              team ? mark(seenAlerts) : commit({ ...s, seenAlerts }, () => {})
            }
          />
        ) : page === 6 ? (
          <Calendar
            key={index}
            rows={rows}
            day={d}
            zone={s.zone}
            show={show}
            add={(date, project) => add("Tâches", project, date)}
          />
        ) : page === 7 ? (
          <Analytics
            key={index}
            s={s}
            day={d}
            show={show}
            save={(targets) => commit({ ...s, targets })}
          />
        ) : page === 5 ? (
          <section key={index}>
            <div className="switches">
              <button
                aria-pressed={settings === "personal"}
                onClick={() => settingsTab("personal")}
              >
                Personnel
              </button>
              {admin && (
                <button
                  aria-pressed={settings === "app"}
                  onClick={() => settingsTab("app")}
                >
                  Application
                </button>
              )}
            </div>
            {!admin || settings === "personal" ? (
              <>
                <h2>Préférences personnelles</h2>
                <p>{self}</p>
                {openOwner && (
                  <button className="primary" onClick={openOwner}>
                    Espace propriétaire
                  </button>
                )}
                <button onClick={() => setLight(!light)}>
                  Thème · {light ? "Clair" : "Sombre"}
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={compact}
                    onChange={(e) => {
                      collapse(e.target.checked);
                      localStorage.setItem(
                        personalKey("sawda-compact"),
                        e.target.checked ? "1" : "0",
                      );
                    }}
                  />{" "}
                  Menu compact
                </label>
                {db && <Feedback db={db} />}
              </>
            ) : (
              <>
                <button onClick={account}>
                  <Wallet />
                  {accountLabel}
                </button>
                <h2>Configuration de l’espace</h2>

                <form onSubmit={submit}>
                  <label>
                    Nom
                    <input name="name" defaultValue={s.name} required />
                  </label>
                  <Branding s={s} />
                  <h3>Automatisations</h3>
                  <label>
                    Relance après inactivité (jours)
                    <input
                      type="number"
                      min="0"
                      max="3650"
                      name="idleDays"
                      defaultValue={s.idleDays || 0}
                    />
                  </label>
                  <label>
                    Seuil des opportunités importantes ({s.currency})
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      name="bigDeal"
                      defaultValue={s.bigDeal || 0}
                    />
                  </label>
                  <label>
                    Fuseau horaire
                    <select name="zone" defaultValue={s.zone}>
                      {Intl.supportedValuesOf("timeZone").map((z) => (
                        <option key={z}>{z}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Devise
                    <select
                      disabled={s.rows.some((r) => r.bills?.length)}
                      name="currency"
                      defaultValue={s.currency}
                    >
                      {Intl.supportedValuesOf("currency").map((z) => (
                        <option key={z}>{z}</option>
                      ))}
                    </select>
                  </label>
                  <h3>Étapes du pipeline</h3>
                  {s.stages.map((x, i) => (
                    <input
                      key={i}
                      name={"stage" + i}
                      defaultValue={x}
                      required
                    />
                  ))}
                  <h3>Poids des priorités</h3>
                  {[
                    "Retard",
                    "Échéance sous 7 jours",
                    "Inactivité de 14 jours",
                    "Priorité haute",
                  ].map((x, i) => (
                    <label key={i}>
                      {x}
                      <input
                        type="number"
                        min="0"
                        max="100"
                        required
                        name={"w" + i}
                        defaultValue={s.weights[i]}
                      />
                    </label>
                  ))}
                  <label>
                    Tâche automatique à chaque entrée en étape ouverte
                    <input
                      name="rule"
                      defaultValue={s.rule}
                      placeholder="Vide pour désactiver"
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      name="overdueRule"
                      defaultChecked={s.overdueRule}
                    />{" "}
                    Créer une relance par projet ouvert en retard
                  </label>

                  <button className="primary" disabled={pending}>
                    Enregistrer
                  </button>
                  {!team && (
                    <button type="button" onClick={() => A("space")}>
                      Nouvel espace
                    </button>
                  )}
                </form>
              </>
            )}
          </section>
        ) : (
          <section>
            <div className="toolbar">
              <Search />
              <input
                placeholder="Rechercher…"
                value={search}
                onChange={(e) => {
                  resetList();
                  Q(e.target.value);
                }}
              />
              <select
                aria-label="Responsable"
                value={owner}
                onChange={(e) => {
                  resetList();
                  O(e.target.value);
                }}
              >
                <option value="">Tous les responsables</option>
                {[...new Set(rows.map((r) => r.owner))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              {!filter && (
                <button
                  onClick={() => {
                    resetList();
                    F("Archives");
                  }}
                >
                  Archives
                </button>
              )}
              {filter && (
                <button onClick={() => F("")}>
                  {filter}
                  <X />
                </button>
              )}
              {directory && (
                <>
                  <button onClick={() => A("csv")}>
                    <Upload />
                    Importer
                  </button>
                  <button onClick={exportCSV}>
                    <Download />
                    Exporter
                  </button>
                </>
              )}
              {page === 3 && (
                <div
                  className="switches projectViews"
                  role="group"
                  aria-label="Vue des projets"
                >
                  <button
                    aria-pressed={!board && !gantt}
                    onClick={() => {
                      timeline(false);
                      K(false);
                    }}
                  >
                    Liste
                  </button>
                  {!developer && (
                    <button
                      aria-pressed={board}
                      onClick={() => {
                        timeline(false);
                        K(true);
                      }}
                    >
                      Kanban
                    </button>
                  )}
                  <button
                    aria-pressed={gantt}
                    onClick={() => {
                      K(false);
                      timeline(true);
                    }}
                  >
                    Gantt
                  </button>
                </div>
              )}
              {page === 3 && !developer && (
                <>
                  <select
                    aria-label="Filtrer par étape"
                    value={stage}
                    onChange={(e) => G(e.target.value)}
                  >
                    <option value="">Toutes les étapes</option>
                    {options}
                  </select>
                </>
              )}
            </div>
            {contacts && (
              <Segments
                key={indexKey}
                storage={indexKey}
                view={{ segment, sort, search, owner }}
                apply={(v) => {
                  resetList();
                  segmentTo(v.segment);
                  sortTo(v.sort);
                  Q(v.search);
                  O(v.owner);
                }}
                count={visible.length}
                day={d}
                chosen={chosen.length}
                select={(all) => pick(all ? [...selectable].slice(0, 50) : [])}
                plan={plan}
                pending={pending}
                write={write}
                eligible={Math.min(50, available.length)}
              />
            )}
            {!!matches?.count && (
              <div className="toolbar">
                <button
                  onClick={() =>
                    commit({ ...s, rows: matches.linked }, () =>
                      J(matches.count + " associations enregistrées"),
                    )
                  }
                >
                  Associer les contacts ({matches.count})
                </button>
              </div>
            )}
            {report && <p role="status">{report}</p>}
            {!visible.length ? (
              empty
            ) : page === 3 && gantt ? (
              <Gantt projects={visible} rows={rows} day={d} show={show} />
            ) : page === 3 && board ? (
              <div className="board">
                {s.stages.map((name, i) => (
                  <article
                    key={i}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.add("drop");
                    }}
                    onDragLeave={(e) =>
                      e.currentTarget.classList.remove("drop")
                    }
                    onDrop={(e) => {
                      e.preventDefault();
                      e.currentTarget.classList.remove("drop");
                      const r = visible.find(
                        (v) =>
                          v.id ===
                          e.dataTransfer.getData("application/x-sawda"),
                      );
                      if (r && !pending && !r.archived && r.stage !== i)
                        update({ ...r, stage: i }, "Étape modifiée");
                    }}
                  >
                    <h3>
                      {name} · {visible.filter((r) => r.stage === i).length}
                    </h3>
                    {visible.filter((r) => r.stage === i).map((r) => line(r))}
                  </article>
                ))}
              </div>
            ) : (
              <>
                {visible.slice(0, limit).map((r) => line(r, true))}
                {visible.length > limit && (
                  <button onClick={() => L(limit + 50)}>Afficher plus</button>
                )}
              </>
            )}
          </section>
        )}
      </main>
      {popup && (
        <dialog
          onCancel={(e) => {
            if (sending) e.preventDefault();
            else close();
          }}
        >
          {sending && <p role="status">Requête en cours…</p>}
          <div inert={sending}>
            <div className="bar">
              <h2>
                {modal === "find"
                  ? "Recherche rapide"
                  : active?.name ||
                    (edit
                      ? (edit.name ? "Modifier" : "Ajouter") +
                        " · " +
                        (edit.ticket ? "ticket" : singular[editing!])
                      : modal === "space"
                        ? "Nouvel espace"
                        : "Importer un CSV")}
              </h2>
              <button aria-label="Fermer" onClick={close}>
                <X />
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            {modal === "find" ? (
              <>
                <input
                  autoFocus
                  className="quick"
                  placeholder="Nom, téléphone, e-mail…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && hits.length) show(hits[0]);
                  }}
                />
                {!hits.length && empty}
                {hits.map((r) => (
                  <button className="line" key={r.id} onClick={() => show(r)}>
                    <div className="grow">
                      {r.name}
                      <small>
                        {r.kind === "Dossiers" ? "Projets" : r.kind}
                      </small>
                    </div>
                    <ArrowUpRight />
                  </button>
                ))}
              </>
            ) : active ? (
              <>
                <p>
                  {active.owner} · {active.created}{" "}
                  {active.stage != null && " · " + s.stages[active.stage]}
                </p>
                {active.link && by(active.link) && (
                  <button onClick={() => show(by(active.link)!)}>
                    {by(active.link)?.name}
                    <ChevronRight />
                  </button>
                )}
                <p>
                  {[
                    active.email,
                    active.phone,
                    active.tag,
                    active.start && "Début " + active.start,
                    active.due,
                    active.time,
                    active.wonOn && "Signature le " + active.wonOn,
                    active.amount != null
                      ? active.amount + " " + s.currency
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {active.ticket && (
                  <p>
                    Ticket · {statusOf(active)} {active.high && "· Urgent"}
                  </p>
                )}
                {!active.archived &&
                  (active.kind === "Contacts" ||
                    active.kind === "Organisations") && (
                    <Customer
                      key={"customer-" + active.id}
                      s={s}
                      root={active}
                      day={d}
                      financial={manage}
                      show={show}
                    />
                  )}
                {manage && (
                  <Attachments
                    lock={lock}
                    db={db}
                    key={(team?.id || index) + active.id}
                    path={
                      (team
                        ? "team/" + team.id
                        : "private/" + (user || "demo") + "/" + index) +
                      "/" +
                      encodeURIComponent(active.id).replaceAll("%", "_")
                    }
                    archived={active.archived}
                    record={(name) =>
                      update(active, "Ajout · " + name, "Document")
                    }
                  />
                )}
                {write && !developer && !active.archived && (
                  <Reach
                    recipient={[
                      active,
                      by(active.link),
                      by(by(active.link)?.link),
                      by(by(by(active.link)?.link)?.link),
                    ].find(
                      (x) =>
                        x?.kind === "Contacts" || x?.kind === "Organisations",
                    )}
                    key={"reach-" + active.id}
                    r={active}
                    blocked={blocked(active)}
                    save={(r, text) => update(r, text)}
                  />
                )}
                {blocked(active) && (
                  <em className="late">
                    Opposition au contact · revue interne uniquement
                  </em>
                )}
                {ranked
                  .find((x) => x.r === active)
                  ?.reasons.map((x) => (
                    <p key={x}>{x}</p>
                  ))}
                {write && !projectOnly && (
                  <div className="toolbar">
                    <button
                      onClick={() => {
                        close();
                        E(active);
                      }}
                    >
                      Modifier
                    </button>
                    {active.kind === "Tâches" && !active.done && (
                      <button
                        className="primary"
                        disabled={pending}
                        onClick={() =>
                          update({ ...active, done: true }, "Terminée")
                        }
                      >
                        <Check />
                        Terminer
                      </button>
                    )}
                    {!developer &&
                      !active.archived &&
                      active.kind !== "Tâches" && (
                        <button
                          onClick={() =>
                            add("Tâches", active.id, undefined, true)
                          }
                        >
                          + Ticket
                        </button>
                      )}
                    {active.kind !== "Tâches" && active.kind !== "Dossiers" && (
                      <button onClick={() => add("Tâches", active.id)}>
                        + Tâche
                      </button>
                    )}
                    {["Contacts", "Organisations"].includes(active.kind) && (
                      <button onClick={() => add("Dossiers", active.id)}>
                        + Projet
                      </button>
                    )}
                    <button
                      onClick={() =>
                        update(
                          { ...active, archived: !active.archived },
                          "Archivage",
                        )
                      }
                    >
                      {active.archived ? "Restaurer" : "Archiver"}
                    </button>
                  </div>
                )}
                {active.kind === "Dossiers" ? (
                  <section>
                    <h3>Tâches du projet</h3>
                    <small>
                      Temps cumulé ·{" "}
                      {duration(
                        seconds(active) +
                          (childrenByProject.get(active.id) || []).reduce(
                            (sum, t) => sum + seconds(t),
                            0,
                          ),
                      )}
                    </small>
                    {write && !active.archived && (
                      <button onClick={() => add("Tâches", active.id)}>
                        + Tâche
                      </button>
                    )}
                    {rows
                      .filter((r) => r.link === active.id)
                      .sort((a, b) =>
                        (a.due || "z").localeCompare(b.due || "z"),
                      )
                      .map((r) => line(r))}
                    {!rows.some((r) => r.link === active.id) && (
                      <p>Aucune tâche</p>
                    )}
                  </section>
                ) : (
                  rows
                    .filter(
                      (r) =>
                        r.link === active.id && (active.archived || !r.ticket),
                    )
                    .map((r) => line(r))
                )}
                {manage && !active.archived && active.kind === "Dossiers" && (
                  <Documents
                    lock={lock}
                    key={"pdf" + active.id}
                    r={active}
                    client={by(active.link)}
                    s={s}
                    day={d}
                    pending={pending}
                    save={update}
                  />
                )}
                {write &&
                  !developer &&
                  !active.archived &&
                  !blocked(active) &&
                  active.kind !== "Tâches" && (
                    <Compose
                      key={"mail" + active.id}
                      r={active}
                      to={
                        active.email ||
                        by(active.link)?.email ||
                        by(by(active.link)?.link)?.email
                      }
                      remote={
                        remote
                          ? (body) => {
                              lock(true);
                              return remote({
                                ...body,
                                id: active.id,
                                index,
                                team: team?.id,
                              }).finally(() => lock(false));
                            }
                          : undefined
                      }
                      pending={pending}
                      save={(text, type, subject) =>
                        update(active, text, type, subject)
                      }
                    />
                  )}
                {write &&
                  !developer &&
                  !active.archived &&
                  active.kind !== "Tâches" && (
                    <Brief
                      key={"brief-" + active.id}
                      tasks={tasks.filter((t) => t.link === active.id)}
                      r={active}
                      day={d}
                      pending={pending}
                      blocked={blocked(active)}
                      save={(text) => update(active, text, "Brouillon")}
                      plan={(name) => {
                        close();
                        E({
                          id: id(),
                          kind: "Tâches",
                          name,
                          owner: active.owner,
                          created: d,
                          due: d,
                          link: active.id,
                          history: [],
                        });
                      }}
                    />
                  )}
                {(active.kind === "Tâches" || active.kind === "Dossiers") &&
                  !projectOnly && (
                    <Work
                      key={"work-" + (team?.id || index) + active.id}
                      storageKey={JSON.stringify([
                        "sawda-clock",
                        user,
                        team?.id || index,
                        active.id,
                      ])}
                      user={user}
                      team={team}
                      row={active}
                      pending={pending}
                      canEdit={write && !active.archived}
                      save={(entry, after) => {
                        const event = {
                          ...entry,
                          actor: self,
                          date:
                            today(s.zone) +
                            " " +
                            new Date().toLocaleTimeString("fr-FR", {
                              timeZone: s.zone,
                            }),
                        };
                        void commit(
                          {
                            ...s,
                            rows: s.rows.map((r) =>
                              r.id === active.id
                                ? { ...r, history: [event, ...r.history] }
                                : r,
                            ),
                          },
                          after,
                        );
                      }}
                    />
                  )}
                <h3>Historique</h3>
                {write && !projectOnly && (
                  <form
                    key={active.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      if (String(f.get("text")).trim())
                        update(
                          active,
                          String(f.get("text")),
                          String(f.get("type")),
                        );
                    }}
                  >
                    <select name="type">
                      {[
                        "Note",
                        "Appel",
                        "Message",
                        "Rendez-vous",
                        "Brouillon",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <textarea
                      name="text"
                      required
                      placeholder="Ajouter une note…"
                    />
                    <button className="primary">Consigner</button>
                  </form>
                )}
                {active.history
                  .filter((h) => !["Temps", "Commentaire"].includes(h.type))
                  .map((h, i) => (
                    <p key={i}>
                      <small>
                        {h.date} · {h.type}
                      </small>
                      {h.text}
                    </p>
                  ))}
              </>
            ) : modal === "csv" ? (
              <>
                <p>CSV · Nom, Email, Téléphone, Étiquette</p>
                <input
                  type="file"
                  accept=".csv"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const parsed = Papa.parse<string[]>(await file.text(), {
                      skipEmptyLines: "greedy",
                    });
                    C([]);
                    H("");
                    if (
                      parsed.errors.length ||
                      parsed.data[0]?.join("|") !==
                        "Nom|Email|Téléphone|Étiquette"
                    )
                      return H("Format CSV incorrect");
                    C(parsed.data);
                  }}
                />
                <p>
                  {imported.length} sur {results.length} lignes
                </p>
                {!!upload?.count && (
                  <p>{upload.count} associations automatiques</p>
                )}
                <button
                  className="primary"
                  disabled={!imported.length || pending}
                  onClick={() =>
                    commit({ ...s, rows: upload!.linked }, () => {
                      J(imported.length + " fiches importées");
                      close();
                    })
                  }
                >
                  Confirmer
                </button>
                {results.map((x, i) => (
                  <p key={i}>
                    {i + 2} · {csv[i + 1][0]} · {x}
                  </p>
                ))}
              </>
            ) : (
              <form onSubmit={submit}>
                <label>
                  Nom
                  <input required name="name" defaultValue={edit?.name} />
                </label>
                {edit ? (
                  <>
                    <label>
                      Responsable
                      {team ? (
                        <select
                          disabled={!manage}
                          name="owner"
                          defaultValue={edit.owner}
                        >
                          {team.members
                            .filter((m) => m.role !== "reader")
                            .map((m) => (
                              <option key={m.id}>{m.email}</option>
                            ))}
                        </select>
                      ) : (
                        <input name="owner" defaultValue={edit.owner} />
                      )}
                    </label>
                    <label>
                      Étiquette
                      <input name="tag" defaultValue={edit.tag} />
                    </label>
                    {edit.ticket && (
                      <>
                        {!by(edit.id) && (
                          <label>
                            Description
                            <textarea name="description" maxLength={2000} />
                          </label>
                        )}
                        <label>
                          <input
                            type="checkbox"
                            name="high"
                            defaultChecked={edit.high}
                          />{" "}
                          Urgent
                        </label>
                      </>
                    )}
                    {editing !== 1 && (
                      <label>
                        {editing === 3 ? "Projet ou fiche liée" : "Fiche liée"}
                        <select
                          required={!!edit.ticket}
                          name="link"
                          defaultValue={edit.link || ""}
                        >
                          <option value="">Aucune</option>
                          {s.rows
                            .filter(
                              (r) =>
                                (!r.archived || r.id === edit.link) &&
                                (r.kind === "Organisations" ||
                                  (editing! >= 2 && r.kind === "Contacts") ||
                                  (editing === 3 && r.kind === "Dossiers")),
                            )
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.kind === "Dossiers" ? "Projet · " : ""}
                                {r.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    {editing! < 2 ? (
                      <>
                        <label>
                          E-mail
                          <input
                            type="email"
                            name="email"
                            defaultValue={edit.email}
                          />
                        </label>
                        <label>
                          Téléphone
                          <input name="phone" defaultValue={edit.phone} />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            name="blocked"
                            defaultChecked={edit.blocked}
                          />{" "}
                          Ne pas contacter
                        </label>
                        {editing === 0 && (
                          <label>
                            <input
                              type="checkbox"
                              name="high"
                              defaultChecked={edit.high}
                            />
                            Priorité haute
                          </label>
                        )}
                      </>
                    ) : (
                      <>
                        <label>
                          Début
                          <input
                            type="date"
                            name="start"
                            defaultValue={edit.start}
                          />
                        </label>
                        <label>
                          Échéance
                          <input
                            type="date"
                            name="due"
                            required={!!edit.ticket}
                            defaultValue={edit.due}
                          />
                        </label>
                        {editing === 3 && (
                          <label>
                            Heure du rendez-vous ({s.zone})
                            <input
                              type="time"
                              name="time"
                              defaultValue={edit.time}
                            />
                          </label>
                        )}
                      </>
                    )}
                    {editing === 2 && (
                      <>
                        <label>
                          Étape
                          <select name="stage" defaultValue={edit.stage}>
                            {options}
                          </select>
                        </label>
                        <label>
                          Date de signature (étape gagnée)
                          <input
                            type="date"
                            name="wonOn"
                            defaultValue={edit.wonOn}
                            max={d}
                          />
                        </label>
                        {manage && (
                          <label>
                            Montant ({s.currency})
                            <input
                              type="number"
                              step=".01"
                              min="0"
                              name="amount"
                              defaultValue={edit.amount}
                            />
                          </label>
                        )}
                        <label>
                          <input
                            name="high"
                            type="checkbox"
                            defaultChecked={edit.high}
                          />{" "}
                          Priorité haute
                        </label>
                      </>
                    )}
                  </>
                ) : (
                  <label>
                    Modèle
                    <select name="model">
                      {Object.keys(templates).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button className="primary" disabled={pending}>
                  Enregistrer
                </button>
              </form>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
