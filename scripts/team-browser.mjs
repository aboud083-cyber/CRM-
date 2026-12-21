import { chromium } from "@playwright/test";
import { build } from "vite";
import assert from "node:assert/strict";
export async function testBrowser(pg, uid) {
  const result = await build({
    logLevel: "error",
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(
        "https://team.example.com",
      ),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY":
        JSON.stringify("local-test"),
    },
    build: { write: false },
  });
  const files = new Map(
    (result[0] ?? result).output.map((f) => [
      "/" + f.fileName,
      f.code || f.source,
    ]),
  );
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  async function login(n, formLink) {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e.message));
    await p.route("**/*", async (r) => {
      const url = new URL(r.request().url()),
        path = url.pathname;
      if (url.hostname === "localhost" && path === "/api/feedback") {
        assert.equal(r.request().headers().authorization, "Bearer test");
        assert.deepEqual(r.request().postDataJSON(), { message: "Mon avis" });
        return r.fulfill({ json: { saved: true } });
      }
      if (url.hostname === "localhost") {
        const body = files.get(path === "/" ? "/index.html" : path);
        if (!body) return r.abort();
        return r.fulfill({
          body,
          contentType: path.endsWith("js")
            ? "application/javascript"
            : path.endsWith("css")
              ? "text/css"
              : "text/html",
        });
      }
      if (url.hostname !== "team.example.com") return r.abort();
      if (path === "/auth/v1/recover" || path === "/auth/v1/logout")
        return r.fulfill({ json: {} });
      if (path === "/auth/v1/resend") {
        const { email, type } = r.request().postDataJSON();
        assert.equal(type, "signup");
        assert.equal(url.searchParams.get("redirect_to"), "http://localhost/");
        if (email === "limit@example.com")
          return r.fulfill({ status: 429, json: { message: "rate limit" } });
        assert.equal(email, "3@example.com");
        return r.fulfill({ json: {} });
      }
      if (
        path === "/auth/v1/token" &&
        r.request().postDataJSON().email === "pending@example.com"
      )
        return r.fulfill({
          status: 400,
          json: { message: "Email not confirmed", code: "email_not_confirmed" },
        });
      if (path === "/auth/v1/signup") {
        const email = r.request().postDataJSON().email;
        if (
          email === "db@example.com" ||
          email === "mail@example.com" ||
          email === "server@example.com"
        )
          return r.fulfill({
            status: 500,
            json: {
              message: email.startsWith("db")
                ? "Database error saving new user"
                : email.startsWith("mail")
                  ? "Error sending confirmation email"
                  : "Unexpected failure",
            },
          });
        assert.equal(r.request().postDataJSON().data.signup_source, undefined);
        assert.equal(r.request().postDataJSON().data.full_name, "Client Test");
        return r.fulfill({ json: { id: uid(3), email: "3@example.com" } });
      }
      if (path === "/auth/v1/user")
        return r.fulfill({ json: { id: uid(n), email: n + "@example.com" } });
      if (path === "/auth/v1/token")
        return r.fulfill({
          json: {
            access_token: "test",
            refresh_token: "test",
            expires_in: 3600,
            token_type: "bearer",
            user: { id: uid(n), email: n + "@example.com" },
          },
        });
      if (n !== 1 && path === "/rest/v1/rpc/sawda_status")
        return r.fulfill({ json: { days: 14, legacy: false } });
      if (path === "/rest/v1/private_crm") return r.fulfill({ json: [] });
      if (
        [
          "/rest/v1/rpc/sawda_marketing",
          "/rest/v1/rpc/sawda_form",
          "/rest/v1/rpc/voltane_team",
          "/rest/v1/rpc/sawda_portal",
          "/rest/v1/rpc/sawda_status",
        ].includes(path)
      ) {
        const { op, args } = r.request().postDataJSON();
        try {
          const json = await pg.transaction(async (tx) => {
            await tx.exec("set local test.uid='" + uid(n) + "'");
            const { workspace, form_id, entry } = r.request().postDataJSON();
            if (path.endsWith("sawda_marketing"))
              return (
                await tx.query(
                  "select public.sawda_marketing($1,$2,$3) result",
                  [op, workspace, JSON.stringify(args)],
                )
              ).rows[0].result;
            if (path.endsWith("sawda_form")) {
              await tx.exec("set local role anon");
              return (
                await tx.query("select public.sawda_form($1,$2) result", [
                  form_id,
                  entry ? JSON.stringify(entry) : null,
                ])
              ).rows[0].result;
            }
            if (path.endsWith("sawda_status"))
              return (await tx.query("select public.sawda_status() result"))
                .rows[0].result;
            return (
              await tx.query(
                path.endsWith("sawda_portal")
                  ? "select public.sawda_portal($1,$2) result"
                  : "select public.voltane_team($1,$2) result",
                [op, JSON.stringify(args)],
              )
            ).rows[0].result;
          });
          return r.fulfill({ json });
        } catch (e) {
          console.error(e.message);
          return r.fulfill({ status: 400, json: { message: e.message } });
        }
      }
      return r.abort();
    });
    if (formLink) {
      await p.goto(formLink);
      return p;
    }
    await p.goto("http://localhost/?utm_source=linkedin");
    if (n === 1) {
      await click(p, "Essayer gratuitement");
      await p.locator("[name=name]").fill("Client Test");
      await p.locator("[name=email]").fill("3@example.com");
      await p.locator("[name=password]").fill("test-only");
      for (const [name, code] of [
        ["db", "AUTH-DB"],
        ["mail", "AUTH-MAIL"],
        ["server", "AUTH-500"],
      ]) {
        await p.locator("[name=email]").fill(name + "@example.com");
        await click(p, "Créer un compte");
        await p.getByText(new RegExp(code)).waitFor();
      }
      await p.locator("[name=email]").fill("3@example.com");
      await click(p, "Créer un compte");
      await p.getByText("Confirmer mon e-mail").waitFor();
      assert.equal(
        await p.locator("[name=email]").inputValue(),
        "3@example.com",
      );
      assert.ok(
        await p.getByRole("button", { name: /Renvoyer le lien/ }).isDisabled(),
      );
      await p.goto("http://localhost/?confirmation");
      await p.locator("[name=email]").fill("3@example.com");
      await click(p, "Renvoyer le lien");
      await p.getByText(/Si ce compte attend/).waitFor();
      await p.goto("http://localhost/");
      await click(p, "Connexion");
      await p.locator("[name=email]").fill("pending@example.com");
      await p.locator("[name=password]").fill("test-only");
      await click(p, "Connexion");
      await p.getByText("Confirmer mon e-mail").waitFor();
      await p.locator("[name=email]").fill("limit@example.com");
      await click(p, "Renvoyer le lien");
      await p.getByText(/Limite d’envoi/).waitFor();
      console.log("Confirmation, renvoi, compte en attente et quota vérifiés");
      await click(p, "Retour");
    }
    await click(p, "Connexion");
    if (n === 1) {
      if (process.env.SAWDA_LOGIN_CAPTURE)
        await p.screenshot({
          path: process.env.SAWDA_LOGIN_CAPTURE,
          animations: "disabled",
        });
      await p.goto(
        "http://localhost/?expired=1#error=access_denied&error_code=otp_expired",
      );
      await p.getByText(/Lien expiré ou déjà utilisé/).waitFor();
      await click(p, "Mot de passe oublié ?");
      await p.locator("[name=email]").fill("1@example.com");
      await click(p, "Envoyer le lien");
      await p.getByText(/Si ce compte existe/).waitFor();
      assert.ok(
        await p.getByRole("button", { name: /Envoyer le lien/ }).isDisabled(),
      );
      await p.goto(
        "http://localhost/?test=1#access_token=test&refresh_token=test&expires_in=3600&token_type=bearer&type=recovery",
      );
      await p.locator("[name=confirm]").fill("test-only");
      await p.locator("[name=password]").fill("test-only");
      await click(p, "Enregistrer");
      await click(p, "Déconnexion");
      await click(p, "Connexion");
    }
    await p.locator("[name=email]").fill(n + "@example.com");
    await p.locator("[name=password]").fill("test-only");
    await click(p, "Connexion");
    await click(p, "Paramètres");
    if (n === 1) {
      await click(p, "Espace propriétaire");
      await p.getByText("tester@example.com", { exact: true }).waitFor();
      await p.getByLabel("Rechercher par e-mail").fill("tester@example.com");
      await p.getByText("1 compte(s)", { exact: true }).waitFor();
      if (process.env.OWNER_CAPTURE)
        await p.screenshot({ path: process.env.OWNER_CAPTURE, fullPage: true });
      await click(p, "Suspendre");
      await click(p, "Confirmer");
      await click(p, "Réactiver");
      await click(p, "Confirmer");
      await p.locator(".entry").getByText("Offert", { exact: true }).waitFor();
      await p.getByRole("button", { name: /Retours ·/ }).click();
      await p.getByText("Facile à utiliser").waitFor();
      await click(p, "← Retour au CRM");
      await click(p, "Paramètres");
    } else {
      assert.equal(await p.getByText(/Espace propriétaire/).count(), 0);
      await p.getByRole("textbox", { name: /Votre retour/ }).fill("Mon avis");
      await click(p, "Envoyer mon avis");
      await p.getByText("Merci pour votre retour.").waitFor();
    }
    await click(p, "Application");
    await click(p, "Abonnement");
    if (n !== 1) {
      await p.getByText(/14 jours d’essai restants/).waitFor();
      assert.equal(await p.getByText(/Espace propriétaire/).count(), 0);
    }
    await click(p, "Retour");
    await click(p, "Équipes");
    return p;
  }
  try {
    const admin = await login(1);
    await admin.getByLabel("Nom de l’entreprise").fill("sawda CRM Studio");
    await click(admin, "Créer une équipe");
    await admin.getByLabel("Adresse du destinataire").fill("5@example.com");
    await click(admin, "Inviter");
    await admin
      .getByRole("button", { name: "Annuler", exact: true })
      .waitFor()
      .catch(async (e) => {
        console.log(await admin.locator("body").innerText());
        throw e;
      });
    const reader = await login(5);
    await reader
      .getByLabel("Code d’invitation")
      .fill(await admin.getByLabel("Code à transmettre").inputValue());
    await click(reader, "Accepter");
    await reader.getByText("Mon accès").waitFor();
    await click(admin, "Actualiser les équipes");
    await admin.getByRole("button", { name: "Retirer", exact: true }).waitFor();
    if (process.env.SAWDA_CAPTURE)
      await admin.screenshot({
        path: process.env.SAWDA_CAPTURE,
        fullPage: true,
        animations: "disabled",
      });
    await click(admin, "Contacts");
    await click(admin, "Ajouter un contact");
    await admin.getByLabel("Nom", { exact: true }).fill("Partagé");
    await click(admin, "Enregistrer");
    await admin.getByText("Partagé", { exact: true }).waitFor();
    await click(reader, "Actualiser les équipes");
    await reader.waitForFunction(
      () =>
        !document.querySelector('[aria-label="Actualiser les équipes"]')
          .disabled,
    );
    await click(reader, "Contacts");
    await reader.getByText("Partagé", { exact: true }).waitFor();
    assert.equal(await reader.getByText("Ajouter un contact").count(), 0);
    assert.equal(
      await reader.getByRole("button", { name: "Automatisations" }).count(),
      0,
    );
    assert.equal(await reader.locator("nav").getByText("Marketing").count(), 0);
    await click(admin, "Automatisations");
    await click(admin, "Nouvelle règle");
    await admin
      .getByRole("combobox", { name: "Quand" })
      .selectOption("created");
    await admin
      .locator(".flowMatches")
      .getByText(/Premier échange · Partagé/)
      .waitFor();
    await click(admin, "Activer la règle");
    await admin
      .locator(".flowTask")
      .getByText(/Premier échange · Partagé/)
      .waitFor();
    await click(admin, "Contacts");
    await admin.getByText("Partagé", { exact: true }).click();
    await click(admin, "+ Ticket");
    await admin.locator("dialog input[name=name]").fill("Incident partagé");
    await click(admin, "Enregistrer");
    await admin.locator("dialog").waitFor({ state: "hidden" });
    await click(admin, "Projets");
    await click(admin, "Ajouter un projet");
    await admin.getByLabel("Nom", { exact: true }).fill("Chantier commun");
    await click(admin, "Enregistrer");
    await admin.getByText("Chantier commun", { exact: true }).click();
    await admin.getByLabel("Mentionner").selectOption(uid(5));
    await admin
      .getByLabel("Commentaire", { exact: true })
      .fill("Réunion prévue vendredi");
    await click(admin, "Commenter");
    await admin
      .locator(".workLog")
      .getByText(/Réunion prévue vendredi/)
      .first()
      .waitFor();
    await click(admin, "Fermer");
    await click(reader, "Actualiser l’espace");

    await reader.waitForFunction(
      () =>
        ![...document.querySelectorAll("button")].find(
          (el) => el.textContent === "Actualiser l’espace",
        )?.disabled,
    );
    await click(reader, "Tickets");
    const status = reader.getByLabel("Statut · Incident partagé");
    await status.waitFor();
    assert.ok(await status.isDisabled());
    assert.equal(await reader.getByText("Nouveau ticket").count(), 0);
    await click(reader, "Notifications");
    await reader.getByText(/Mention ·/).waitFor();
    await reader
      .getByRole("button", { name: /Chantier commun/ })
      .first()
      .click();
    await reader.getByText(/Réunion prévue vendredi/).waitFor();
    assert.equal(
      await reader.getByRole("button", { name: "Commenter" }).count(),
      0,
    );
    await click(reader, "Fermer");
    await click(reader, "Équipes");
    await click(reader, "Retour à mes espaces privés");
    await click(reader, "Contacts");
    assert.equal(await reader.getByText("Partagé", { exact: true }).count(), 0);
    const dev = await login(3);
    await dev.getByRole("button", { name: /Atelier.*Développeur/ }).click();
    await dev.getByText("Projet Alpha", { exact: true }).click();
    assert.equal(
      await dev
        .locator("nav")
        .getByText(
          /Équipes|Finances|Performance|Abonnement|Pilotage|Automatisations|Tickets|Marketing/,
        )
        .count(),
      0,
    );
    await click(dev, "+ Tâche");
    await dev.getByLabel("Nom", { exact: true }).fill("Validation technique");
    await click(dev, "Enregistrer");
    await dev.locator("dialog").waitFor({ state: "hidden" });
    await click(dev, "Tâches");
    await dev.getByText("Validation technique", { exact: true }).waitFor();
    assert.equal(await reader.locator("nav").getByText("Marketing").count(), 1);
    await click(admin, "Marketing");
    await click(admin, "Nouvelle campagne");
    await admin
      .getByLabel("Titre de la campagne")
      .fill("Demander une démonstration");
    await admin.getByLabel("Organisme qui recueille").fill("Atelier Horizon");
    await admin
      .getByLabel("Présentation et")
      .fill(
        "Découvrez nos services. Notre équipe vous répondra sous 48 heures.",
      );
    await click(admin, "Publier le formulaire");
    const link = await admin
      .getByRole("link", { name: /Ouvrir le formulaire/ })
      .getAttribute("href");
    const visitor = await login(0, link);
    await visitor.setViewportSize({ width: 390, height: 900 });
    await visitor.getByLabel("Nom complet").fill("Lina Martin");
    await visitor.getByLabel("E-mail").fill("lina@example.org");
    await visitor
      .getByLabel("Votre demande")
      .fill("Je souhaite organiser une démonstration.");
    await visitor.getByRole("checkbox").check();
    await visitor.screenshot({
      path: "/tmp/marketing-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await click(visitor, "Envoyer ma demande");
    await visitor.getByText(/Merci, votre demande/).waitFor();
    await click(admin, "Actualiser");
    await admin.getByLabel(/Planifier les 2 étapes/).check();
    await admin.setViewportSize({ width: 1440, height: 1140 });
    await admin.evaluate(() => window.scrollTo(0, 0));
    await admin.screenshot({
      path: "/tmp/marketing.png",
      animations: "disabled",
      fullPage: true,
    });
    await click(admin, "Créer le contact");
    await admin.getByText(/Suivi · 0 \/ 2 tâches/).waitFor();
    await admin.locator(".inquiry").waitFor({ state: "detached" });
    await click(admin, "Contacts");
    await admin.getByText("Lina Martin", { exact: true }).click();
    await admin
      .locator(".customer")
      .getByText(/Répondre à la demande/)
      .waitFor();
    console.log("Formulaire anonyme, import et séquence vérifiés");
    console.log("Deux sessions et séparation privé/partagé vérifiées");
  } finally {
    await b.close();
  }
}
