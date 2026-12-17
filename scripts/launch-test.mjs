import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";
const pg = new PGlite();
const id = (n) => "00000000-0000-4000-8000-00000000000" + n;
await pg.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema voltane;
create table public.private_crm(id integer);create table voltane.teams(id integer);
grant insert on public.private_crm to authenticated;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
insert into auth.users values ('${id(1)}',now()-interval '30 days');`);
const sql = fs.readFileSync("supabase/migrations/004_launch.sql", "utf8");
await pg.exec(sql);
await pg.exec(
  `insert into auth.users values ('${id(2)}',now()),('${id(3)}',now()-interval '15 days'),('${id(4)}',null);`,
);
await pg.exec(sql);
async function status(n) {
  await pg.exec("set role authenticated; set test.uid='" + id(n) + "'");
  return (await pg.query("select public.sawda_status() as data")).rows[0].data;
}
assert.equal((await status(1)).legacy, true);
assert.equal((await status(2)).days, 14);
assert.equal((await status(2)).legacy, false);
await pg.exec("insert into public.private_crm values(2)");
assert.equal((await status(3)).days, 0);
await assert.rejects(
  pg.exec("insert into public.private_crm values(3)"),
  /Essai terminé/,
);

await assert.rejects(status(4), /vérifiée/);
await assert.rejects(
  pg.query("select * from public.sawda_access"),
  /permission/,
);
await assert.rejects(
  pg.query("update public.sawda_access set owner_access=true"),
  /permission/,
);
await pg.exec(
  `reset role;update public.sawda_access set owner_access=true where account='${id(1)}';insert into public.sawda_access(account,plan,yearly,paid_until) values ('${id(3)}','Pro',true,now()+interval '1 year');`,
);
assert.equal((await status(3)).plan, "Pro");
await pg.exec("insert into public.private_crm values(3)");
assert.equal((await status(3)).stats, null);
const stats = (await status(1)).stats;
assert.equal(stats.users, 3);
assert.equal(stats.active, 1);
assert.equal(stats.trial, 1);
assert.equal(Math.round(stats.monthly * 100), 1583);
console.log(
  "Accès existants, essais, échéances, droits et statistiques vérifiés",
);
await pg.close();
