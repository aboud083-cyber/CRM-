import { test } from "node:test";
import assert from "node:assert/strict";
import handle from "../api/voltane.mjs";
Object.assign(process.env, {
  VITE_SUPABASE_URL: "https://mock.example.com",
  VITE_SUPABASE_PUBLISHABLE_KEY: "test",
  OPENAI_API_KEY: "fake",
  RESEND_API_KEY: "fake",
  VOLTANE_FROM: "test@example.com",
  VOLTANE_USERS: "owner@example.com",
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
  return Response.json(
    path === "/emails"
      ? { id: "mail" }
      : { output: [{ content: [{ type: "output_text", text: "Bonjour" }] }] },
  );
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
      body: { id: "a", index: 0, op: "draft", ...body },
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
test("Brouillon sans notes privées", async () => {
  assert.deepEqual(await run({}), [200, { draft: "Bonjour" }]);
  assert.ok(!calls.at(-1).body.includes("privé"));
});
test("Envoi confirmé et dédoublonné", async () => {
  assert.deepEqual(await run(mail), [200, { accepted: true }]);
  const key = calls.at(-1).headers["Idempotency-Key"];
  assert.ok(key);
  await run(mail);
  assert.equal(calls.at(-1).headers["Idempotency-Key"], key);
});
