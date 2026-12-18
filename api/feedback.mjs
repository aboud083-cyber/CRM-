import { createClient } from "@supabase/supabase-js";

export default async function feedback(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (status, error) => res.status(status).json({ error });
  if (req.method !== "POST") return fail(405, "POST requis");
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) return fail(401, "Connexion requise.");
  const text =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!text || text.length > 2000) return fail(400, "Avis invalide.");
  const {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: key,
    RESEND_API_KEY,
    SAWDA_FEEDBACK_TO: to,
    SAWDA_FEEDBACK_FROM: from = "sawda CRM <onboarding@resend.dev>",
  } = process.env;
  if (!url || !key) return fail(503, "Service indisponible.");
  let email;
  try {
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: auth } },
    });
    const {
      data: { user },
    } = await db.auth.getUser(auth.slice(7));
    if (!user?.email_confirmed_at || !user.email)
      return fail(401, "Reconnectez-vous.");
    email = user.email;
    // Le même jeton applique les contrôles de suspension et de quota du CRM.
    const { error } = await db.rpc("sawda_portal", {
      op: "feedback",
      args: { message: text },
    });
    if (error) {
      if (error.message.includes("cinq retours"))
        return fail(429, "Limite de cinq retours par heure.");
      return fail(403, "Impossible d’enregistrer votre avis.");
    }
  } catch {
    return fail(503, "Enregistrement indisponible.");
  }
  // Une panne du transport ne doit pas provoquer une deuxième soumission.
  if (!RESEND_API_KEY || !to || !/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(to)) {
    console.warn("feedback: configuration e-mail manquante");
  } else {
    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(4500),
        headers: {
          Authorization: "Bearer " + RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "sawda CRM · Nouvel avis utilisateur",
          text: [
            "Nouvel avis sur sawda CRM",
            "Adresse du compte · " + email,
            new Date().toISOString(),
            "",
            "Message de l’utilisateur",
            text,
          ].join("\n"),
        }),
      });
      if (!result.ok) console.warn("feedback: refus Resend", result.status);
    } catch {
      console.warn("feedback: transport indisponible");
    }
  }
  return res.status(200).json({ saved: true });
}
