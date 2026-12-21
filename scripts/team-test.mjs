import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite();
const uid = (n) => "00000000-0000-4000-8000-00000000000" + n;
await pg.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
insert into auth.users values ${[1, 2, 3, 4, 5].map((i) => "('" + uid(i) + "','" + i + "@example.com',now())").join(",")};`);
const sql = fs.readFileSync("supabase/migrations/002_teams.sql", "utf8");
await pg.exec(sql);
await pg.exec(sql);
await pg.exec(`create schema storage;
create table storage.buckets(id text primary key,name text, public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated;
grant select,insert on storage.objects to authenticated;`);
const migration = fs.readFileSync(
  "supabase/migrations/003_documents.sql",
  "utf8",
);
await pg.exec(migration);
await pg.exec(migration);
await pg.exec(
  "create role service_role;create table public.private_crm(id int)",
);
await pg.exec(fs.readFileSync("supabase/migrations/004_launch.sql", "utf8"));
const projects = fs.readFileSync(
  "supabase/migrations/005_projects.sql",
  "utf8",
);
await pg.exec(projects);
await pg.exec(projects);
await pg.exec("set role authenticated");
let team;
async function call(n, op, args = {}) {
  await pg.exec("set test.uid='" + uid(n) + "'");
  return (
    await pg.query("select public.voltane_team($1,$2) result", [
      op,
      JSON.stringify({ team, ...args }),
    ])
  ).rows[0].result;
}
const doc = {
  name: "Atelier",
  zone: "Europe/Paris",
  currency: "EUR",
  weights: [40, 25, 20, 15],
  stages: ["Ouvert", "Gagné", "Perdu"],
  rows: [
    { kind: "Contacts", history: [], name: "A", id: "a" },
    { kind: "Contacts", history: [], name: "B", id: "b" },
  ],
};
team = (await call(1, "create", { doc })).id;
await assert.rejects(call(2, "load"), /refusé/);
await assert.rejects(pg.query("select * from voltane.teams"), /permission/);
for (const [n, role] of [
  [2, "agent"],
  [3, "reader"],
  [4, "manager"],
]) {
  await call(1, "invite", { email: n + "@example.com", role });
  const { id } = (await call(n, "list")).invites[0];
  await assert.rejects(call(5, "accept", { id }), /invalide/);
  await call(n, "accept", { id });
  await assert.rejects(call(n, "accept", { id }), /invalide/);
}
const upload = (name) =>
  pg.query("insert into storage.objects values ('voltane-v7',$1)", [name]);
await call(1, "load");
await upload("private/" + uid(1) + "/0/a/doc.pdf");
await upload("team/" + team + "/a/doc.pdf");
for (const n of [2, 3, 5, 4, 1]) {
  await pg.exec("set test.uid='" + uid(n) + "'");
  assert.equal(
    (await pg.query("select * from storage.objects")).rows.length,
    n === 1 ? 2 : n === 4 ? 1 : 0,
  );
  if (n !== 1)
    await assert.rejects(
      upload("private/" + uid(1) + "/0/a/other.pdf"),
      /row-level/,
    );
  if (![1, 4].includes(n))
    await assert.rejects(upload("team/" + team + "/a/other.pdf"), /row-level/);
}
console.log("Accès aux documents vérifiés");
const s = await call(1, "load");
await assert.rejects(call(1, "remove", { id: uid(1) }), /propre/);
await assert.rejects(call(3, "save", s), /Lecture/);
await assert.rejects(
  call(4, "invite", { email: "5@example.com", role: "reader" }),
  /Administration/,
);
await assert.rejects(
  call(4, "save", { rev: s.rev, doc: { ...s.doc, name: "autre" } }),
  /Configuration/,
);
s.doc.rows[0].owner = uid(2);
await call(4, "save", s);
await assert.rejects(call(1, "save", s), /concurrente/);
const part = await call(2, "load");
assert.equal(part.doc.rows.length, 1);
await assert.rejects(
  call(2, "save", {
    rev: part.rev,
    doc: {
      ...part.doc,
      rows: [
        ...part.doc.rows,
        {
          kind: "Dossiers",
          history: [],
          name: "D",
          owner: uid(2),
          id: "d",
          link: "b",
        },
      ],
    },
  }),
  /incompatible/,
);
part.doc.rows[0].name = "A2";
await call(2, "save", part);
assert.deepEqual((await call(1, "load")).doc.rows.map((x) => x.name).sort(), [
  "A2",
  "B",
]);
await call(1, "role", { id: uid(2), role: "reader" });
await assert.rejects(call(2, "save", part), /Lecture/);
await call(1, "remove", { id: uid(2) });
await assert.rejects(call(2, "load"), /refusé/);
await call(1, "invite", { email: "5@example.com", role: "reader" });
const { id } = (await call(5, "list")).invites[0];
await pg.exec(
  "reset role;update voltane.invites set expires=now()-interval '1 day'; set role authenticated",
);
await assert.rejects(call(5, "accept", { id }), /invalide/);
assert.equal((await call(5, "list")).teams.length, 0);
await call(1, "role", { id: uid(3), role: "developer" });
const full = await call(1, "load");
full.doc.rows.push({
  name: "Projet Alpha",
  kind: "Dossiers",
  id: "p",
  owner: uid(1),
  amount: 2450,
  history: [],
  stage: 0,
  bills: [{ number: "secret" }],
});
await call(1, "save", full);
const dev = await call(3, "load");
assert.equal(dev.doc.rows.length, 1);
assert.equal(dev.members.length, 1);
assert.equal(dev.doc.rows[0].amount, undefined);
assert.equal(dev.doc.rows[0].bills, undefined);
await assert.rejects(
  call(3, "invite", { role: "admin", email: "x@example.com" }),
  /Administration/,
);
const task = {
  name: "Livraison",
  kind: "Tâches",
  id: "t",
  link: "p",
  history: [],
  owner: uid(3),
};
dev.doc.rows.push({ ...task, owner: uid(1) });
await assert.rejects(call(3, "save", dev), /interdite/);
dev.doc.rows[1] = task;
dev.doc.rows[0].amount = 0;
const saved = await call(3, "save", dev);
assert.equal(saved.doc.rows.length, 2);
assert.equal(
  (await call(1, "load")).doc.rows.find((r) => r.id === "p").amount,
  2450,
);
// OWNERTEST
await pg.exec(`reset role;
alter table auth.users add column created_at timestamptz default now(), add column last_sign_in_at timestamptz,add column raw_user_meta_data jsonb;
update public.sawda_access set owner_access=true where account='${uid(1)}';
alter table public.private_crm enable row level security;
create policy mock on public.private_crm for all to authenticated using (true);
grant select,insert on public.private_crm to authenticated;
insert into public.private_crm values (1);`);
const ownerSql = fs.readFileSync("supabase/migrations/006_owner.sql", "utf8");
await pg.exec(ownerSql);
await pg.exec(ownerSql);
const cleanup = fs.readFileSync(
  "supabase/migrations/007_owner_cleanup.sql",
  "utf8",
);
await pg.exec(cleanup);
await pg.exec(cleanup);
await pg.exec(
  `insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ('${uid(6)}','tester@example.com',now()-interval '16 days','{"signup_source":"linkedin"}');set role authenticated`,
);
async function portal(n, op, args = {}) {
  await pg.exec("set test.uid='" + uid(n) + "'");
  return (
    await pg.query("select public.sawda_portal($1,$2) d", [
      op,
      JSON.stringify(args),
    ])
  ).rows[0].d;
}
const status = async () =>
  (await pg.query("select public.sawda_status() d")).rows[0].d;
const tester = { id: uid(6), days: 7 };
await assert.rejects(portal(6, "list"), /Propriétaire/);
await assert.rejects(portal(6, "gift", tester), /Propriétaire/);
await assert.rejects(portal(1, "suspend", { id: uid(1) }), /invalide/);
const directory = await portal(1, "list", { search: "tester@example.com" });
assert.equal(directory.total, 1);
assert.equal("linkedin" in directory, false);
assert.equal("linkedin" in directory.accounts[0], false);
assert.equal((await status()).stats.expired, 1);
await portal(1, "extend", tester);
await portal(6, "visit");
assert.equal((await status()).days, 7);
await portal(1, "gift", tester);
await portal(6, "feedback", { message: "Facile à utiliser" });
assert.ok((await status()).gift);
const message = (await portal(1, "messages")).items[0];
assert.equal(message.email, "tester@example.com");
await portal(1, "handle", { id: message.id, handled: true });
assert.equal((await portal(1, "list")).pending, 0);
assert.equal((await status()).stats.monthly, 0);
await portal(1, "suspend", { id: uid(3) });
await assert.rejects(call(3, "load"), /suspendu/);
assert.equal((await status()).suspended, true);
assert.equal(
  (await pg.query("select * from public.private_crm")).rows.length,
  0,
);
await assert.rejects(upload("private/" + uid(3) + "/0/a/doc.pdf"));
await portal(1, "resume", { id: uid(3) });
assert.equal((await call(3, "load")).role, "developer");
console.log(
  "Accès propriétaire, essais, cadeaux, retours et suspensions vérifiés",
);
await pg.exec("reset role");
const planning = fs.readFileSync(
  "supabase/migrations/008_planning.sql",
  "utf8",
);
await pg.exec(planning);
await pg.exec(planning);
await pg.exec("set role authenticated");
const issued = await call(1, "invite", {
  role: "reader",
  email: "tester@example.com",
});
const firstCode = issued.pending[0].passcode;
const replaced = await call(1, "invite", {
  role: "reader",
  email: "tester@example.com",
});
const incoming = (await call(6, "list")).invites[0];
assert.ok(firstCode && firstCode !== replaced.pending[0].passcode);
assert.equal(incoming.passcode, undefined);
await assert.rejects(call(6, "accept", { id: incoming.id }), /Code/);
await assert.rejects(
  call(6, "accept", { id: incoming.id, passcode: firstCode }),
  /Code/,
);
assert.equal(
  (
    await call(6, "accept", {
      id: incoming.id,
      passcode: replaced.pending[0].passcode,
    })
  ).role,
  "reader",
);
const work = await call(3, "load");
work.doc.rows.find((x) => x.id === "t").start = "2026-03-01";
const edited = await call(3, "save", work);
edited.doc.rows.find((x) => x.id === "t").start = "2026-03-04";
assert.equal(
  (await call(3, "save", edited)).doc.rows.find((x) => x.id === "t").start,
  "2026-03-04",
);
console.log("Codes privés, rotation et planning développeur vérifiés");
await pg.exec("reset role");
const finance = fs.readFileSync("supabase/migrations/009_finance.sql", "utf8");
await pg.exec(finance);
await pg.exec(finance);
await pg.exec("set role authenticated");
const before = await call(1, "load");
const project = before.doc.rows.find((r) => r.id === "p");
project.history.push(
  ...["Paiement", "PDF", "Modification"].map((type) => ({
    type,
    date: "2026-03-01",
    text: type === "Modification" ? "Montant · 400 → 2450" : "secret",
  })),
);
before.doc.bigDeal = 12345;
await call(1, "save", before);
for (const n of [6, 3]) {
  const view = await call(n, "load");
  assert.equal(view.doc.bigDeal, undefined);
  assert.doesNotMatch(JSON.stringify(view.doc), /secret|2450/);
}
assert.equal(
  (await call(4, "load")).doc.rows.find((r) => r.id === "p").amount,
  2450,
);
await call(1, "role", { id: uid(6), role: "agent" });
const assign = await call(1, "load");
assign.doc.rows.find((r) => r.id === "p").owner = uid(6);
await call(1, "save", assign);
const agent = await call(6, "load");
assert.doesNotMatch(JSON.stringify(agent.doc), /secret|2450|12345/);
const row = agent.doc.rows.find((r) => r.id === "p");
row.amount = 99;
await assert.rejects(call(6, "save", agent), /financières/);
delete row.amount;
row.tag = "test";
assert.doesNotMatch(
  JSON.stringify(await call(6, "save", agent)),
  /secret|2450|12345/,
);
const check = await call(1, "load");
assert.equal(check.doc.bigDeal, 12345);
const preserved = check.doc.rows.find((r) => r.id === "p");
assert.equal(preserved.tag, "test");
assert.equal(preserved.amount, 2450);
assert.deepEqual(preserved.bills, project.bills);
assert.deepEqual(preserved.history, project.history);
await call(1, "role", { id: uid(6), role: "reader" });
console.log("Protection financière vérifiée");
await pg.exec("reset role");
const marketing = fs.readFileSync(
  "supabase/migrations/010_marketing.sql",
  "utf8",
);
await pg.exec(marketing);
await pg.exec(marketing);
await pg.exec("set role authenticated");
async function campaign(n, op, args = {}, workspace = "private:0") {
  await pg.exec("set test.uid='" + uid(n) + "'");
  return (
    await pg.query("select public.sawda_marketing($1,$2,$3) result", [
      op,
      workspace,
      JSON.stringify(args),
    ])
  ).rows[0].result;
}
const config = {
  title: "Essai",
  publisher: "Studio",
  description: "Démo",
  steps: [{ action: "Appeler", delay: 1 }],
};
const [campaign1] = await campaign(1, "create", config);
const cid = campaign1.id;
await assert.rejects(
  campaign(1, "create", { ...config, steps: [{ action: "", delay: -1 }] }),
);
assert.deepEqual(await campaign(2, "list"), []);
await assert.rejects(
  campaign(2, "toggle", { id: cid, active: false }),
  /introuvable/,
);
await campaign(1, "create", config, "team:" + team);
await assert.rejects(campaign(6, "list", {}, "team:" + team), /Administration/);
const submission = {
  name: "Test",
  email: "TEST@example.org",
  consent: true,
  message: "Bonjour",
};
async function submit(entry = null) {
  return (
    await pg.query("select public.sawda_form($1,$2) result", [
      cid,
      entry && JSON.stringify(entry),
    ])
  ).rows[0].result;
}
await pg.exec("reset role;set role anon");
await assert.rejects(pg.query("select * from voltane.inquiries"), /permission/);
await assert.rejects(
  pg.query("select public.sawda_marketing('list','private:0')"),
  /permission/,
);
assert.deepEqual(await submit(), {
  title: "Essai",
  publisher: "Studio",
  description: "Démo",
});
await assert.rejects(submit({ ...submission, consent: false }), /invalides/);
await assert.rejects(submit({ ...submission, email: "invalid" }), /invalides/);
await submit({ ...submission, website: "trap", email: "spam@example.org" });
await submit(submission);
await submit({ ...submission, email: "test@example.org" });
await pg.exec("reset role;set role authenticated");
const [inbound] = await campaign(1, "list");
assert.equal(inbound.received, 1);
assert.equal(inbound.inbox.length, 1);
assert.equal(inbound.inbox[0].email, "test@example.org");
await campaign(1, "dismiss", { id: cid, lead: inbound.inbox[0].id });
assert.equal((await campaign(1, "list"))[0].inbox.length, 0);
for (let i = 0; i < 50; i++)
  await submit({ ...submission, email: "lead" + i + "@example.net" });
await assert.rejects(submit(submission), /Limite/);
await campaign(1, "toggle", { id: cid, active: false });
await assert.rejects(submit(submission), /indisponible/);
await campaign(1, "delete", { id: cid });
console.log(
  "Campagnes, isolation, consentement et formulaires publics vérifiés",
);
if (process.argv.includes("--browser"))
  await (await import("./team-browser.mjs")).testBrowser(pg, uid);
await pg.close();
console.log("Tests PostgreSQL réussis");
