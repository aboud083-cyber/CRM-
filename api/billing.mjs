import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
const rates = new Map([
  ["Starter", 900],
  ["Pro", 1900],
  ["Business", 4900],
]);
export default async function handle(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (code, error) => res.status(code).json({ error });
  if (req.method !== "POST") return fail(405, "POST");
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return fail(401, "auth");
  const { op, plan, yearly } = req.body || {};
  if (
    !["checkout", "sync", "cancel"].includes(op) ||
    (op === "checkout" && (!rates.has(plan) || typeof yearly !== "boolean"))
  )
    return fail(400, "request");
  const {
    STRIPE_TEST_KEY: key,
    SAWDA_SITE_URL: site,
    SUPABASE_SECRET_KEY: secret,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: pub,
  } = process.env;
  if (!key?.startsWith("sk_test_") || !secret || !site || !url || !pub)
    return fail(503, "setup");
  try {
    const origin = new URL(site);
    if (
      origin.protocol !== "https:" ||
      origin.origin !== site.replace(/\/$/, "")
    )
      return fail(503, "setup");
    const options = {
      auth: { persistSession: false, autoRefreshToken: false },
    };
    const {
      data: { user },
    } = await createClient(url, pub, options).auth.getUser(token);
    if (!user?.email_confirmed_at) return fail(401, "auth");
    const db = createClient(url, secret, options);
    const table = () => db.from("sawda_access");
    const { data: row, error } = await table()
      .select("customer,suspended")
      .eq("account", user.id)
      .maybeSingle();
    if (error) return fail(503, "setup");
    if (row?.suspended) return fail(403, "suspended");
    async function stripe(path, body, id) {
      const headers = {
        Authorization: "Bearer " + key,
        "Stripe-Version": "2024-06-20",
      };
      if (id)
        headers["Idempotency-Key"] = createHash("sha256")
          .update(user.id + ":" + id)
          .digest("hex");
      const r = await fetch("https://api.stripe.com/v1/" + path, {
        method: body ? "POST" : "GET",
        headers,
        body: body ? new URLSearchParams(body) : undefined,
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error();
      const result = await r.json();
      if (result.livemode) throw Error();
      return result;
    }
    let customer = row?.customer;
    if (!customer) {
      if (op !== "checkout") return fail(409, "missing");
      const c = await stripe(
        "customers",
        { email: user.email, "metadata[account]": user.id },
        "customer",
      );
      customer = c.id;
      if (!customer) throw Error();
      const saved = await table().upsert(
        { account: user.id, customer },
        { onConflict: "account" },
      );
      if (saved.error) throw Error();
    }
    const list = await stripe(
      "subscriptions?customer=" +
        encodeURIComponent(customer) +
        "&status=all&limit=100",
    );
    const sub = list.data.find(
      (s) =>
        s.customer === customer &&
        s.metadata?.account === user.id &&
        [
          "active",
          "trialing",
          "past_due",
          "incomplete",
          "unpaid",
          "paused",
        ].includes(s.status),
    );
    if (op === "checkout") {
      if (sub) return fail(409, "existing");
      const back = origin.origin + "/?billing=";
      const session = await stripe(
        "checkout/sessions",
        {
          customer,
          mode: "subscription",
          success_url: back + "success",
          cancel_url: back + "cancel",
          "subscription_data[metadata][account]": user.id,
          "subscription_data[metadata][plan]": plan,
          "line_items[0][price_data][product_data][name]":
            "sawda CRM · " + plan,
          "line_items[0][price_data][currency]": "eur",
          "line_items[0][price_data][unit_amount]": String(
            rates.get(plan) * (yearly ? 10 : 1),
          ),
          "line_items[0][price_data][recurring][interval]": yearly
            ? "year"
            : "month",
          "line_items[0][quantity]": "1",
        },
        "checkout-" +
          plan +
          "-" +
          yearly +
          "-" +
          Math.floor(Date.now() / 1800000),
      );
      if (new URL(session.url).origin !== "https://checkout.stripe.com")
        throw Error();
      return res.status(200).json({ url: session.url });
    }
    if (op === "cancel") {
      if (!sub || sub.status !== "active") return fail(409, "missing");
      const result = await stripe(
        "subscriptions/" + encodeURIComponent(sub.id),
        { cancel_at_period_end: "true" },
      );
      if (!result.cancel_at_period_end) throw Error();
      sub.cancel_at_period_end = true;
    }
    const state = {
      plan: null,
      yearly: false,
      paid_until: null,
      ending: false,
    };
    if (sub?.status === "active") {
      const price = sub.items.data[0].price;
      const name = sub.metadata.plan;
      const annual = price.recurring.interval === "year";
      if (
        !rates.has(name) ||
        price.currency !== "eur" ||
        price.unit_amount !== rates.get(name) * (annual ? 10 : 1) ||
        sub.livemode !== false
      )
        throw Error();
      Object.assign(state, {
        plan: name,
        yearly: annual,
        paid_until: new Date(sub.current_period_end * 1000).toISOString(),
        ending: !!sub.cancel_at_period_end,
      });
    }
    const saved = await table()
      .update(state)
      .eq("account", user.id)
      .eq("customer", customer);
    if (saved.error) throw Error();
    return res.status(200).json({ ok: true });
  } catch {
    return fail(502, "service");
  }
}
