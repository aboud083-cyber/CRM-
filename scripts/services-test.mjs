import { test } from "node:test";
import assert from "node:assert/strict";
import handle from "../api/sawda.mjs";
Object.assign(process.env, {
  VITE_SUPABASE_URL: "https://mock.example.com",
  VITE_SUPABASE_PUBLISHABLE_KEY: "test",
  RESEND_API_KEY: "fake",
  SAWDA_FROM: "test@example.com",
  SAWDA_USERS: "owner@example.com",
});
const row = {
  id: "a",
  name: "Client",
  email: "client@example.com",
  history: [{ type: "Note", text: "privé" }],
};
const calls = [];
globalThis.fetch = async (url, options) => {
  const path = new URL(url).pathname;
  if (path === "/auth/v1/user")
    return Response.json({
      id: "owner",
      email: "owner@example.com",
      email_confirmed_at: "2026-01-01",
    });
  if (path === "/rest/v1/private_crm")
    return Response.json([{ spaces: [{ rows: [row] }] }]);
  if (path === "/rest/v1/rpc/voltane_team")
    return Response.json({ role: "reader", doc: { rows: [row] } });
  calls.push(options);
  assert.equal(path, "/emails");
  return Response.json({ id: "mail" });
};
async function run(body, authorization = "Bearer test") {
  const res = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(value) {
      return [this.code, value];
    },
  };
  return handle(
    {
      method: "POST",
      headers: { authorization },
      body: { id: "a", index: 0, op: "send", ...body },
    },
    res,
  );
}
const mail = {
  op: "send",
  to: row.email,
  confirmed: true,
  subject: "Suivi",
  text: "Bonjour",
};
test("Refus avant transmission", async () => {
  assert.equal((await run({}, ""))[0], 401);
  assert.equal((await run({ team: "x" }))[0], 403);
  assert.equal((await run({ ...mail, confirmed: false }))[0], 400);
  assert.equal((await run({ ...mail, to: "other@example.com" }))[0], 400);
  row.blocked = true;
  assert.equal((await run(mail))[0], 403);
  row.blocked = false;
  assert.equal(calls.length, 0);
});
test("Aucune transmission pour une action non prise en charge", async () => {
  assert.equal((await run({ op: "draft" }))[0], 400);
  assert.equal(calls.length, 0);
});
test("Envoi confirmé et dédoublonné", async () => {
  assert.deepEqual(await run(mail), [200, { accepted: true }]);
  assert.ok(!calls.at(-1).body.includes("privé"));
  const key = calls.at(-1).headers["Idempotency-Key"];
  assert.ok(key);
  await run(mail);
  assert.equal(calls.at(-1).headers["Idempotency-Key"], key);
});

import feedback from "../api/feedback.mjs";
test("Avis enregistré avant envoi au destinataire fixe, y compris si Resend échoue", async (t) => {
  process.env.SAWDA_FEEDBACK_TO = "admin@example.com";
  const events = [];
  let refused = false,
    quota = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    events.push(path);
    if (path === "/auth/v1/user")
      return Response.json({
        id: "account",
        email: "sender@example.com",
        email_confirmed_at: "2026-01-01",
      });
    if (path === "/rest/v1/rpc/sawda_portal") {
      assert.deepEqual(JSON.parse(options.body), {
        op: "feedback",
        args: { message: "Retour test" },
      });
      return quota
        ? Response.json(
            { message: "Limite de cinq retours par heure" },
            { status: 400 },
          )
        : Response.json({});
    }
    const mail = JSON.parse(options.body);
    events.push(mail);
    return Response.json({}, { status: refused ? 403 : 200 });
  });
  const invoke = (authorization = "Bearer test") =>
    feedback(
      {
        method: "POST",
        headers: { authorization },
        body: {
          to: "other@example.com",
          email: "fake@example.com",
          message: "Retour test",
        },
      },
      {
        setHeader() {},
        status(code) {
          return { json: (value) => [code, value] };
        },
      },
    );
  assert.equal((await invoke(""))[0], 401);
  assert.deepEqual(await invoke(), [200, { saved: true }]);
  assert.deepEqual(events.slice(0, 3), [
    "/auth/v1/user",
    "/rest/v1/rpc/sawda_portal",
    "/emails",
  ]);
  assert.deepEqual(events[3].to, ["admin@example.com"]);
  assert.match(events[3].text, /sender@example.com/);
  assert.match(events[3].text, /Retour test/);
  refused = true;
  assert.deepEqual(await invoke(), [200, { saved: true }]);
  quota = true;
  assert.equal((await invoke())[0], 429);
  assert.equal(events.filter((x) => x === "/emails").length, 2);
});
