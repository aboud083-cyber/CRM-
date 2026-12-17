import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const valid = (s, max) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= max;
export default async function handle(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status, error) => res.status(status).json({ error });
  if (req.method !== "POST") return fail(405, "POST requis");
  if (!req.headers.authorization?.startsWith("Bearer "))
    return fail(401, "Connexion requise");
  const {
    RESEND_API_KEY,
    SAWDA_FROM = process.env.VOLTANE_FROM,
    SAWDA_USERS = process.env.VOLTANE_USERS,
    VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY,
  } = process.env;
  const { op, id, index, team, subject, text, to, confirmed } = req.body || {};
  if (op !== "send" || !valid(id, 100)) return fail(400, "Requête invalide");
  if (
    !SAWDA_USERS ||
    !VITE_SUPABASE_URL ||
    !VITE_SUPABASE_PUBLISHABLE_KEY ||
    !RESEND_API_KEY ||
    !SAWDA_FROM
  )
    return fail(503, "Envoi indisponible.");
  try {
    const token = req.headers.authorization.slice(7);
    const client = createClient(
      VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: req.headers.authorization } },
      },
    );
    const {
      data: { user },
    } = await client.auth.getUser(token);
    if (!user?.email_confirmed_at || !user.email)
      return fail(401, "Connexion vérifiée requise");
    if (
      !SAWDA_USERS.split(",")
        .map((s) => s.trim().toLowerCase())
        .includes(user.email.toLowerCase())
    )
      return fail(403, "Compte non autorisé pour les services externes.");
    let space;
    if (team) {
      const { data } = await client.rpc("voltane_team", {
        op: "load",
        args: { team },
      });
      if (!data || ["reader", "developer"].includes(data.role))
        return fail(403, "Accès refusé");
      space = data.doc;
    } else if (Number.isInteger(index) && index >= 0) {
      const { data } = await client
        .from("private_crm")
        .select("spaces")
        .eq("user_id", user.id)
        .maybeSingle();
      space = data?.spaces?.[index];
    }
    const row = space?.rows?.find((r) => r.id === id);
    if (!row || row.kind === "Tâches") return fail(403, "Fiche indisponible");
    let current = row,
      recipient;
    const chain = new Set();
    while (current) {
      if (current.blocked || current.archived || chain.has(current.id))
        return fail(403, "Contact bloqué ou archivé");
      chain.add(current.id);
      recipient ||= current.email;
      if (!current.link) break;
      current = space.rows.find((r) => r.id === current.link);
      if (!current) return fail(403, "Lien invalide");
    }

    if (
      confirmed !== true ||
      !valid(subject, 180) ||
      /[\r\n]/.test(subject) ||
      !valid(text, 8000) ||
      !valid(to, 254) ||
      to !== recipient ||
      !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(to)
    )
      return fail(400, "Confirme le destinataire, l’objet et le contenu.");
    const payload = {
      from: SAWDA_FROM,
      to: [to],
      reply_to: user.email,
      subject,
      text,
    };
    const headers = {
      "Content-Type": "application/json",
      Authorization: "Bearer " + RESEND_API_KEY,
    };
    headers["Idempotency-Key"] = createHash("sha256")
      .update(JSON.stringify([user.id, id, payload]))
      .digest("hex");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) return fail(502, "Envoi indisponible.");
    const result = await response.json();
    if (result.id) return res.status(200).json({ accepted: true });

    return fail(502, "Réponse incomplète du service.");
  } catch {
    return fail(
      502,
      "Résultat incertain. Vérifie le service avant de réessayer.",
    );
  }
}
