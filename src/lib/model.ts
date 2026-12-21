import type { Bill } from "./ledger";
export type Kind = "Contacts" | "Organisations" | "Dossiers" | "Tâches";
export type Row = {
  ticket?: "Nouveau" | "En cours" | "En attente";
  heat?: "Froid" | "Tiède" | "Chaud";
  bills?: Bill[];
  id: string;
  name: string;
  kind: Kind;
  owner: string;
  created: string;
  link?: string;
  start?: string;
  due?: string;
  time?: string;
  wonOn?: string;
  lostOn?: string;
  trigger?: string;
  email?: string;
  phone?: string;
  tag?: string;
  amount?: number;
  stage?: number;
  high?: boolean;
  blocked?: boolean;
  done?: boolean;
  archived?: boolean;
  history: {
    actor?: string;
    seconds?: number;
    mention?: string;
    eventId?: string;
    alreadyCustomer?: boolean;
    subject?: string;
    date: string;
    text: string;
    type: string;
  }[];
};
export type Space = {
  workflows?: import("./flows").Flow[];
  name: string;
  zone: string;
  brand?: { accent: string; logo?: string };
  currency: string;
  stages: string[];
  rows: Row[];
  weights: number[];
  idleDays?: number;
  bigDeal?: number;
  goals?: Record<string, Record<string, number>>;
  targets?: Record<string, number>;
  rule: string;
  overdueRule?: boolean;
  seenAlerts?: string[];
};
export const templates = {
  Conseil: ["Découverte", "Proposition", "Signé", "Perdu"],
  Commerce: ["Demande", "Devis", "Commandé", "Abandonné"],
  Maintenance: ["Reçu", "Planifié", "Intervention", "Résolu", "Annulé"],
  Vierge: ["Ouvert", "Réussi", "Échoué"],
};
export function blank(
  name: string,
  model: keyof typeof templates = "Vierge",
): Space {
  return {
    name,
    zone: "Europe/Paris",
    currency: "EUR",
    stages: [...templates[model]],
    rows: [],
    weights: [40, 25, 20, 15],
    rule: "",
  };
}
export function today(zone: string) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(
    new Date(),
  );
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
}
export function summary(s: Space, d: string) {
  const rows = s.rows.filter((r) => !r.archived);
  const tasks = rows
    .filter((r) => r.kind === "Tâches" && !r.done)
    .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
  const open = rows.filter(
    (r) => r.kind === "Dossiers" && (r.stage ?? 0) < s.stages.length - 2,
  );
  const overdue = tasks.filter((t) => t.due && t.due < d);
  const due = tasks.filter((t) => t.due === d);
  const planned = new Set(tasks.filter((t) => t.due).map((t) => t.link));
  const late = new Set(overdue.map((t) => t.link));
  const missing = open.filter((r) => !planned.has(r.id));
  function priority(r: Row) {
    const last =
      r.history
        .find((h) => ["Appel", "Message", "Rendez-vous"].includes(h.type))
        ?.date.slice(0, 10) || r.created;
    const flags = [
      late.has(r.id),
      r.due && r.due >= d && r.due <= shift(d, 7),
      last <= shift(d, -14),
      r.high,
    ];
    const reasons = [
      "Tâche en retard",
      "Échéance proche",
      "Sans échange depuis 14 j",
      "Priorité haute",
    ].flatMap((label, i) => (flags[i] ? [label + " +" + s.weights[i]] : []));
    return {
      reasons,
      score: Math.min(
        100,
        s.weights.reduce((n, w, i) => n + (flags[i] ? w : 0), 0),
      ),
    };
  }
  const ranked = open
    .map((r) => ({ r, ...priority(r) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.r.due || "z").localeCompare(b.r.due || "z") ||
        a.r.id.localeCompare(b.r.id),
    );
  return { rows, tasks, open, overdue, due, missing, ranked };
}
export function demo() {
  const s = blank("Atelier Horizon", "Conseil"),
    d = today(s.zone);
  const names = [
    "Camille Laurent",
    "Hugo Martin",
    "Inès Robert",
    "Louis Petit",
    "Sarah Moreau",
    "Nora Simon",
  ];
  const projects = [
    "Refonte du site web",
    "Stratégie de marque",
    "Audit de performance",
    "Identité visuelle",
    "Accompagnement annuel",
    "Campagne de lancement",
  ];
  const actions = [
    "Relancer le devis",
    "Confirmer le rendez-vous",
    "Envoyer la proposition",
    "Préparer le compte rendu",
    "Planifier un appel",
  ];
  names.forEach((name, i) => {
    const base = {
      owner: i % 3 === 1 ? "Léa Bernard" : "Alex Dubois",
      created: shift(d, -18),
      history: [],
    };
    s.rows.push(
      {
        ...base,
        id: "c" + i,
        kind: "Contacts",
        name,
        email: "contact" + i + "@example.com",
      },
      {
        ...base,
        id: "p" + i,
        kind: "Dossiers",
        name: projects[i],
        stage: i % 2,
        link: "c" + i,
        amount: 1500 + i * 500,
        high: i === 0,
        start: shift(d, i - 3),
        due: shift(d, 3 + i * 2),
      },
    );
    if (actions[i])
      s.rows.push({
        ...base,
        id: "t" + i,
        kind: "Tâches",
        name: actions[i],
        link: "p" + i,
        start: shift(d, -4),
        due: shift(d, Math.min(0, i - 2)),
      });
  });
  return [s, blank("Studio Rivage", "Commerce")];
}

// Les étiquettes des anciens CSV correspondent au nom de l’organisation.
export function matchOrganizations(rows: Row[], day: string) {
  const key = (value: string) =>
    value.trim().normalize("NFC").toLocaleLowerCase("fr");
  const orgs = new Map<string, string | null>();
  for (const r of rows)
    if (!r.archived && r.kind === "Organisations") {
      const k = key(r.name);
      orgs.set(k, orgs.has(k) ? null : r.id);
    }
  let count = 0;
  const linked = rows.map((r) => {
    if (r.kind !== "Contacts" || r.archived || r.link || !r.tag) return r;
    const link = orgs.get(key(r.tag));
    if (!link) return r;
    count++;
    return {
      ...r,
      link,
      history: [{ date: day, type: "Association", text: r.tag }, ...r.history],
    };
  });
  return { linked, count };
}
export function sales(s: Space, month: string) {
  const deals = s.rows.filter((r) => !r.archived && r.kind === "Dossiers");
  const won = deals.filter((r) => r.stage === s.stages.length - 2);
  const sum = (list: Row[]) =>
    list.reduce((v, r) => v + Math.round((r.amount ?? 0) * 100), 0) / 100;
  const total = (m: string) => sum(won.filter((r) => r.wonOn?.startsWith(m)));
  const bars = s.stages.map((label, i) => {
    const list = deals.filter((r) => r.stage === i);
    return { label, value: sum(list), count: list.length };
  });
  const wins = won.filter((r) => r.wonOn?.startsWith(month)),
    losses = deals.filter(
      (r) => r.stage === s.stages.length - 1 && r.lostOn?.startsWith(month),
    );
  const performance = [
    ...new Set([...wins, ...losses].map((r) => r.owner)),
  ].map((owner) => {
    const signed = wins.filter((r) => r.owner === owner),
      lost = losses.filter((r) => r.owner === owner).length;
    const days = signed
      .map((r) => (Date.parse(r.wonOn!) - Date.parse(r.created)) / 86400000)
      .filter((n) => n >= 0);
    return {
      owner,
      count: signed.length,
      lost,
      rate: Math.round((100 * signed.length) / (signed.length + lost)),
      average: signed.length ? sum(signed) / signed.length : null,
      cycle: days.length
        ? Math.round(days.reduce((a, b) => a + b) / days.length)
        : null,
    };
  });
  return {
    performance,
    bars,
    total,
    unknown: won.filter((r) => !r.wonOn),
    value: total(month),
    target: s.targets?.[month] ?? 0,
  };
}
