import { test } from "node:test";
import assert from "node:assert/strict";
import billing from "../api/billing.mjs";
Object.assign(process.env, {
  STRIPE_TEST_KEY: "sk_test_mock",
  SUPABASE_SECRET_KEY: "test-only",
  VITE_SUPABASE_URL: "https://example.test",
  VITE_SUPABASE_PUBLISHABLE_KEY: "test",
  SAWDA_SITE_URL: "https://crm.example.test",
});
let row = {},
  active = false,
  checkout,
  live = false;
const subscription = {
  id: "sub_test",
  livemode: false,
  status: "active",
  metadata: { account: "me", plan: "Pro" },
  customer: "cus_test",
  items: {
    data: [
      {
        price: {
          unit_amount: 19000,
          currency: "eur",
          recurring: { interval: "year" },
        },
      },
    ],
  },
  current_period_end: 2000000000,
};
globalThis.fetch = async (url, options) => {
  const u = new URL(url);
  if (u.hostname === "example.test") {
    if (u.pathname === "/auth/v1/user")
      return Response.json({
        id: "me",
        email: "me@example.test",
        email_confirmed_at: "2026-03-01",
      });
    if (u.pathname === "/rest/v1/sawda_access") {
      if (options.method === "GET")
        return Response.json(row.customer ? [row] : []);
      Object.assign(row, JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
  }
  assert.equal(u.hostname, "api.stripe.com");
  assert.equal(options.headers.Authorization, "Bearer sk_test_mock");
  switch (u.pathname) {
    case "/v1/customers":
      return Response.json({ id: "cus_test" });
    case "/v1/subscriptions":
      return Response.json({
        data: active ? [{ ...subscription, livemode: live }] : [],
      });
    case "/v1/checkout/sessions":
      checkout = options.body;
      return Response.json({ url: "https://checkout.stripe.com/c/pay/test" });
    case "/v1/subscriptions/sub_test":
      return Response.json({ cancel_at_period_end: true });
    default:
      throw Error();
  }
};
async function invoke(body, authorization = "Bearer test") {
  return billing(
    { method: "POST", headers: { authorization }, body },
    {
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(value) {
        return [this.code, value];
      },
    },
  );
}
const order = {
  op: "checkout",
  yearly: true,
  plan: "Pro",
  price: 1,
  account: "someone",
};
test("Clés de production et commandes non autorisées refusées", async () => {
  assert.equal((await invoke(order, ""))[0], 401);
  assert.equal((await invoke({ ...order, plan: "Free" }))[0], 400);
  process.env.STRIPE_TEST_KEY = "sk_live_FAKE";
  assert.equal((await invoke(order))[0], 503);
  process.env.STRIPE_TEST_KEY = "sk_test_mock";
});
test("Stripe test, rattachement et prix imposés côté serveur", async () => {
  assert.equal((await invoke(order))[0], 200);
  assert.equal(row.account, "me");
  assert.equal(checkout.get("line_items[0][price_data][unit_amount]"), "19000");
  assert.equal(checkout.get("subscription_data[metadata][account]"), "me");
  assert.equal(
    checkout.get("success_url"),
    "https://crm.example.test/?billing=success",
  );
  assert.equal((await invoke({ op: "sync", plan: "Pro" }))[0], 200);
  assert.equal(row.plan, null);
});
test("Contrôle du mode, activation et arrêt du renouvellement", async () => {
  active = true;
  live = true;
  assert.equal((await invoke({ op: "sync" }))[0], 502);
  assert.equal(row.plan, null);
  live = false;
  assert.equal((await invoke({ op: "sync" }))[0], 200);
  assert.equal(row.plan, "Pro");
  assert.equal((await invoke(order))[0], 409);
  assert.equal((await invoke({ op: "cancel" }))[0], 200);
  assert.equal(row.ending, true);
});
test("Un compte suspendu ne peut pas lancer un paiement", async () => {
  row.suspended = true;
  assert.equal((await invoke(order))[0], 403);
  delete row.suspended;
});
