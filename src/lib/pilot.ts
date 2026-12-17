import { lastTouch } from "./growth";
import { ledger, money } from "./ledger";
import { shift, summary, type Row, type Space } from "./model";

export function restricted(r: Row, by: (id?: string) => Row | undefined) {
  const parent = by(r.link);
  return !!(
    r.blocked ||
    parent?.blocked ||
    by(parent?.link)?.blocked ||
    by(by(parent?.link)?.link)?.blocked
  );
}

export function automate(space: Space, day: string): Space {
  if (!space.overdueRule && !space.idleDays) return space;
  const used = new Set(space.rows.map((r) => r.trigger));
  const lookup = new Map(space.rows.map((r) => [r.id, r]));
  const extra: Row[] = [];
  for (const r of space.rows) {
    if (
      space.idleDays &&
      r.kind === "Contacts" &&
      !r.archived &&
      lastTouch(r) <= shift(day, -space.idleDays) &&
      !restricted(r, (id) => lookup.get(id || ""))
    ) {
      const trigger = JSON.stringify(["idle", r.id, lastTouch(r)]);
      if (!used.has(trigger)) {
        used.add(trigger);
        extra.push({
          id: crypto.randomUUID(),
          trigger,
          owner: r.owner,
          link: r.id,
          kind: "Tâches",
          name: "Reprendre contact · " + r.name,
          created: day,
          due: day,
          history: [
            {
              date: day,
              type: "Automatisation",
              text: "Aucun échange depuis le " + lastTouch(r),
            },
          ],
        });
      }
    }
    if (
      !space.overdueRule ||
      r.kind !== "Dossiers" ||
      r.archived ||
      !r.due ||
      r.due >= day ||
      (r.stage ?? 0) >= space.stages.length - 2
    )
      continue;
    const trigger = JSON.stringify([r.id, r.due]);
    if (used.has(trigger)) continue;
    used.add(trigger);
    const review = restricted(r, (id) => (id ? lookup.get(id) : undefined));
    extra.push({
      id: crypto.randomUUID(),
      trigger,
      owner: r.owner,
      link: r.id,
      kind: "Tâches",
      name: (review ? "Revue interne" : "Relance") + " · " + r.name,
      created: day,
      due: day,
      history: [
        {
          date: day,
          type: "Automatisation",
          text: "Échéance du dossier dépassée le " + r.due,
        },
      ],
    });
  }
  return extra.length ? { ...space, rows: [...extra, ...space.rows] } : space;
}

export function notices(space: Space, day: string, clock: string) {
  const seen = new Set(space.seenAlerts);
  const { tasks, open } = summary(space, day);
  const reminders = ledger(space.rows, day)
    .filter(
      (x) =>
        x.b.kind === "Facture" && x.left > 0 && x.b.expires <= shift(day, 1),
    )
    .map(({ r, b, left, late }) => {
      const label =
        (late
          ? "Relancer"
          : b.expires === day
            ? "Échéance du jour"
            : "Demain") +
        " · " +
        b.number +
        " · " +
        money(left, b.currency);
      const key = JSON.stringify(["invoice", r.id, b.number, left, day]);
      return {
        r: { ...r, due: b.expires, time: undefined },
        label,
        key,
        late,
        read: seen.has(key),
      };
    });
  if (space.bigDeal)
    for (const r of open)
      if ((r.amount || 0) >= space.bigDeal) {
        const key = JSON.stringify(["opportunity", r.id, r.amount]);
        reminders.push({
          r: { ...r, time: undefined, due: r.due || day },
          key,
          label:
            "Opportunité · " +
            money(Math.round(r.amount! * 100), space.currency),
          read: seen.has(key),
          late: false,
        });
      }
  return [...tasks, ...open]
    .flatMap((r) => {
      if (!r.due || r.due > shift(day, 1)) return [];
      const late = r.due < day || (r.due === day && !!r.time && r.time < clock);
      const label = late
        ? "En retard"
        : r.due === day
          ? "Aujourd’hui"
          : "Demain";
      const key = JSON.stringify([r.id, r.due, r.time, label]);
      return [{ r, label, key, late, read: seen.has(key) }];
    })
    .concat(reminders)
    .sort(
      (a, b) =>
        Number(b.late) - Number(a.late) ||
        (a.r.due! + (a.r.time || "z")).localeCompare(
          b.r.due! + (b.r.time || "z"),
        ),
    );
}

export function answer(space: Space, day: string, question: string) {
  const q = question
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
  const { rows, due, overdue, missing, ranked, open, tasks } = summary(
    space,
    day,
  );
  const amount = (list: Row[]) =>
    list.reduce((v, r) => v + Math.round((r.amount ?? 0) * 100), 0) / 100;
  if (/combien|montant|valeur|signer|potentiel/.test(q)) {
    const month = open.filter((r) => r.due?.startsWith(day.slice(0, 7)));
    return {
      title:
        amount(month).toLocaleString("fr-FR", {
          style: "currency",
          currency: space.currency,
        }) +
        " de potentiel · dossiers ouverts à échéance ce mois-ci, sans pondération",
      list: month,
    };
  }
  if (/sans suite|sans (prochaine )?action/.test(q))
    return { title: "Dossiers ouverts sans tâche datée", list: missing };
  if (/priorit|risqu|perd/.test(q))
    return {
      title: "Priorités opérationnelles · ce score ne prédit pas une perte",
      list: ranked.map((x) => x.r),
    };
  if (/rendez|agenda|rdv/.test(q))
    return {
      title: "Rendez-vous à venir ou à traiter",
      list: tasks
        .filter((r) => r.time)
        .sort((a, b) => (a.due! + a.time).localeCompare(b.due! + b.time)),
    };
  if (/retard/.test(q)) return { title: "Tâches en retard", list: overdue };
  if (/rappel|relanc|aujourd|appeler|contacter/.test(q))
    return {
      title: "Actions à traiter · retards puis journée en cours",
      list: [...overdue, ...due],
    };
  const list = rows.filter(
    (r) =>
      q.includes(
        r.name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""),
      ) ||
      r.name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").includes(q),
  );
  return {
    title: list.length
      ? "Ouvre une fiche pour consulter son résumé et préparer la suite."
      : "Quelle fiche cherches-tu ? Essaie son nom ou une question proposée.",
    list,
  };
}
