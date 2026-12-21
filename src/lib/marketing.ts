import { shift, type Row, type Space } from "./model";
import { restricted } from "./pilot";
export type Lead = {
  id: string;
  name: string;
  email: string;
  message: string;
  sent: string;
};
export type FormInfo = {
  title: string;
  description: string;
  publisher: string;
};
export type Campaign = FormInfo & {
  id: string;
  active: boolean;
  received: number;
  inbox: Lead[];
  steps: { action: string; delay: number }[];
};
export function audience(s: Space, c: Campaign) {
  const lookup = new Map(s.rows.map((r) => [r.id, r]));
  const emails = new Map<string, Row[]>(),
    accepted = new Set<string>(),
    members = new Map<string, string>();
  const already = new Set<string>();
  const prefix = "campaign:" + c.id + ":";
  for (const r of s.rows)
    if (r.kind === "Contacts") {
      const mail = r.email?.trim().toLowerCase();
      if (mail) emails.set(mail, [...(emails.get(mail) || []), r]);
      for (const h of r.history)
        if (
          h.type === "Campagne" &&
          typeof h.eventId === "string" &&
          h.eventId.startsWith(prefix)
        ) {
          accepted.add(h.eventId.slice(prefix.length));
          if (h.alreadyCustomer) already.add(r.id);
          members.set(r.id, h.date.slice(0, 10));
        }
    }
  const converted = new Set<string>();
  for (const r of s.rows)
    if (
      !r.archived &&
      r.kind === "Dossiers" &&
      r.link &&
      r.stage === s.stages.length - 2 &&
      r.wonOn &&
      members.has(r.link) &&
      !already.has(r.link) &&
      r.wonOn >= members.get(r.link)!
    )
      converted.add(r.link);
  const inbox = c.inbox.map((lead) => {
    const matches = emails.get(lead.email.trim().toLowerCase()) || [];
    const existing = matches[0];
    const reason = accepted.has(lead.id)
      ? "Déjà validée"
      : matches.length > 1
        ? "Plusieurs contacts à vérifier"
        : existing?.archived
          ? "Contact archivé"
          : existing && restricted(existing, (id) => lookup.get(id || ""))
            ? "Opposition au contact"
            : existing && members.has(existing.id)
              ? "Déjà dans la campagne"
              : "";
    return { lead, existing, reason };
  });
  const tasks = s.rows.filter(
    (r) => r.kind === "Tâches" && r.trigger?.startsWith(prefix) && !r.archived,
  );
  const contacts = s.rows.filter(
    (r) => r.kind === "Contacts" && members.has(r.id),
  );
  return {
    inbox,
    members,
    converted,
    tasks,
    contacts,
    prospects: members.size - already.size,
  };
}
export function approve(
  s: Space,
  c: Campaign,
  id: string,
  day: string,
  self: string,
  plan: boolean,
): Space {
  const match = audience(s, c).inbox.find((x) => x.lead.id === id);
  if (!match || match.reason) return s;
  const { lead, existing } = match;
  const key = "campaign:" + c.id + ":" + id;
  const row: Row = existing || {
    id: crypto.randomUUID(),
    kind: "Contacts",
    name: lead.name,
    owner: self,
    created: day,
    email: lead.email,
    history: [],
  };
  const contact: Row = {
    ...row,
    history: [
      {
        type: "Campagne",
        eventId: key,
        alreadyCustomer:
          !!existing &&
          s.rows.some(
            (x) =>
              x.kind === "Dossiers" &&
              x.link === existing.id &&
              x.stage === s.stages.length - 2,
          ),
        date: day,
        actor: self,
        text: [c.title, lead.message, "Accord de rappel · " + lead.sent]
          .filter(Boolean)
          .join(" · "),
      },
      ...row.history,
    ],
  };
  const steps: Row[] = plan
    ? c.steps.map((step, i) => ({
        kind: "Tâches",
        id: crypto.randomUUID(),
        link: contact.id,
        trigger: key + ":" + i,
        owner: contact.owner,
        name: step.action + " · " + contact.name,
        due: shift(day, step.delay),
        created: day,
        history: [{ type: "Campagne", text: c.title, date: day, actor: self }],
      }))
    : [];
  return {
    ...s,
    rows: [...steps, contact, ...s.rows.filter((r) => r.id !== contact.id)],
  };
}
