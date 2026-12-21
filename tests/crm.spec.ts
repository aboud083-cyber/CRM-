import { test, expect } from "@playwright/test";
for (const width of [390, 1440])
  test("Suivi " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page).toHaveTitle("sawda CRM");
    await expect(page.locator("aside h2")).toHaveText("sawda CRM");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(btn("Terminer Relancer le devis")).toBeVisible();
    await page.screenshot({ path: "/tmp/crm" + width + ".png" });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await btn("Terminer Relancer le devis").click();
    await expect(btn("Terminer Relancer le devis")).toHaveCount(0);
    await btn("Ajouter un contact").click();
    const create = async (name: string) => {
      await page.getByLabel("Nom", { exact: true }).fill(name);
      await btn("Enregistrer").click();
    };
    await create("Alice Test");
    const nav = async () => {
      if (width === 390) await page.locator(".mobile").click();
    };
    await nav();
    await btn("Contacts").click();
    await page.getByText("Alice Test").click();
    await btn("+ Projet").click();
    await create("Projet test");
    await nav();
    await btn("Projets").click();
    await page.getByText("Projet test").click();
    await btn("+ Tâche").click();
    await create("Vérifier");
    await page.reload();
    await expect(btn("Terminer Vérifier")).toBeVisible();
    await nav();
    await page.getByLabel("Espace", { exact: true }).selectOption("1");
    await expect(page.getByText("Aucun élément à afficher.")).toHaveCount(2);
  });
test("Import de 1 000 lignes, réimport et restauration", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Contacts").click();
  const upload = async () => {
    await btn("Importer").click();
    await page.locator("input[type=file]").setInputFiles({
      name: "crm.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        [
          "Nom,Email,Téléphone,Étiquette",
          ...Array.from(
            { length: 1000 },
            (_, i) => "Test " + i + ",a" + i + "@example.com,,",
          ),
        ].join("\n"),
      ),
    });
  };
  await upload();
  await expect(page.getByText("1000 sur 1000 lignes")).toBeVisible();
  await btn("Confirmer").click();
  await upload();
  await expect(page.getByText("0 sur 1000 lignes")).toBeVisible();
  await expect(btn("Confirmer")).toBeDisabled();
  await btn("Fermer").click();
  await page.getByText("Test 0", { exact: true }).click();
  await btn("Archiver").click();
  await btn("Archives").click();
  await page.getByText("Test 0", { exact: true }).click();
  await btn("Restaurer").click();
  await expect(page.getByText("Aucun élément à afficher.")).toBeVisible();
});
test("Calendrier, glisser-déposer et objectifs", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Calendrier");
  await click("Nouveau rendez-vous");
  await page.getByLabel("Nom", { exact: true }).fill("Entretien découverte");
  await page.locator("input[type=time]").fill("14:30");
  await click("Enregistrer");
  await expect(page.getByText("14:30")).toBeVisible();
  await click("Semaine");
  await click("RDV uniquement");
  await expect(page.locator(".days button")).toHaveCount(7);
  await expect(page.getByText("14:30")).toBeVisible();
  await click("7 jours →");
  await expect(page.getByText("14:30")).toHaveCount(0);
  await click("Projets");
  await click("Kanban");
  const won = page.locator("article").nth(2);
  await page.locator("article .line").first().dragTo(won);
  await expect(won.getByText("Refonte du site web")).toBeVisible({
    timeout: 3000,
  });
  await click("Performance");
  await page.getByLabel(/Objectif mensuel/).fill("3000");
  await click("Enregistrer");
  await expect(page.getByText(/50 % de l’objectif/)).toBeVisible();
  await page.reload();
  await click("Performance");
  await expect(page.getByText(/50 % de l’objectif/)).toBeVisible();
  await click("Mois précédent");
  await expect(page.getByLabel(/Objectif mensuel/)).toHaveValue("0");
});
test("Import des contacts avant les organisations", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  for (const [kind, row] of [
    ["Contacts", "Client A,,,Éclat Solaire"],
    ["Organisations", "Éclat Solaire,,,Client"],
  ]) {
    await click(kind);
    await click("Importer");
    await page.locator("input[type=file]").setInputFiles({
      name: "crm.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Nom,Email,Téléphone,Étiquette\n" + row),
    });
    await click("Confirmer");
  }
  await page.getByText("Éclat Solaire", { exact: true }).click();
  await expect(page.locator("dialog").getByText("Client A")).toBeVisible();
});
test("Suivi, brouillon et notifications persistantes", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Suivi");
  await page
    .getByLabel("Recherche de fiche", { exact: true })
    .fill("Camille Laurent");
  await click("Rechercher une fiche");
  await page.getByRole("button", { name: /^Camille Laurent/ }).click();
  await page.getByText("Synthèse").click();
  await click("Préparer un brouillon");
  await page.getByLabel("Brouillon").fill("Essai interne sawda CRM");
  await click("Enregistrer sans envoyer");
  await page.reload();
  await click("Contacts");
  await page.getByRole("button", { name: /^Camille Laurent/ }).click();
  await expect(
    page.locator("dialog p").filter({ hasText: "Essai interne sawda CRM" }),
  ).toBeVisible();
  await click("Fermer");
  await click("Notifications");
  await click("Tout marquer comme lu");
  await page.reload();
  await click("Notifications");
  await expect(page.getByText("0 non lues")).toBeVisible();
});
test("Activation des relances et rechargement", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Projets");
  await click("Ajouter un projet");
  await page.getByLabel("Nom", { exact: true }).fill("Devis test");
  await page.getByLabel("Échéance", { exact: true }).fill("2020-01-01");
  await click("Enregistrer");
  await click("Paramètres");
  await click("Application");
  await page.getByLabel(/Créer une relance/).check();
  await click("Enregistrer");
  await page.reload();
  await expect(
    page.getByText("Relance · Devis test", { exact: true }),
  ).toHaveCount(1);
});
test("Identité graphique propre à chaque espace", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Paramètres");
  await click("Application");
  await page.getByLabel("Couleur d’accent").selectOption("mint");
  await page.locator("input[type=file]").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: await page.locator("aside h2").screenshot(),
  });
  await expect(page.locator("fieldset img")).toBeVisible();
  await click("Enregistrer");
  await page.reload();
  await expect(page.locator("[data-accent=mint] aside img")).toBeVisible();
  await page.getByLabel("Espace", { exact: true }).selectOption("1");
  await expect(page.locator("aside img")).toHaveCount(0);
});
test("PDF et messagerie", async ({ page }, info) => {
  await page.goto("/");
  const open = () =>
    page.getByText("Refonte du site web", { exact: true }).first().click();
  await open();
  await page.getByText("Devis et facture PDF").click();
  await page.getByLabel("Référence").fill("DEV-001");
  await page.getByLabel("Validité").fill("2030-12-31");
  const file = page.waitForEvent("download", { timeout: 8000 });
  await page.getByText("Télécharger le PDF").click();
  const pdf = await file;
  await pdf.saveAs(info.outputPath("devis.pdf"));
  expect(pdf.suggestedFilename()).toContain("DEV-001");
  await page.keyboard.press("Escape");
  await open();
  await page.getByText("Écrire un e-mail").click();
  await page
    .getByLabel("Message", { exact: true })
    .fill("Notre prochain rendez-vous");
  await page.getByText("Garder le brouillon").click();
  await page.reload();
  await page.getByRole("button", { name: "Messagerie" }).click();
  await expect(page.getByText("Notre prochain rendez-vous")).toBeVisible();
});
test("Devis, conversion, acompte et solde", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const open = () =>
    page.getByText("Refonte du site web", { exact: true }).first().click();
  const pdf = async () => {
    const file = page.waitForEvent("download");
    await click("Télécharger le PDF");
    await file;
    await expect(page.locator("dialog")).toHaveCount(0);
  };
  await open();
  await page.getByText("Devis et facture PDF").click();
  await page.getByLabel("Référence").fill("DEV-02");
  await page.getByLabel("Validité").fill("2030-10-10");
  await pdf();
  await open();
  await click("Transformer en facture");
  await page.getByLabel("Référence").fill("FAC-02");
  await expect(page.getByLabel("Prix HT")).toHaveValue("1500");
  await pdf();
  await click("Finances");
  const invoice = () =>
    page.getByRole("button", { name: /FAC-02 · Refonte/ }).click();
  await invoice();
  page.on("dialog", (d) => d.accept());
  await page.getByLabel(/Versement/).fill("500");
  await click("Enregistrer le paiement");
  await expect(page.getByText(/Partielle/)).toBeVisible();
  await page.reload();
  await click("Finances");
  await invoice();
  await expect(page.getByLabel(/Versement/)).toHaveValue("1000");
  await click("Enregistrer le paiement");
  await expect(page.getByText(/Réglée/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 850 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
});
test("Prospection, WhatsApp, document et restauration", async ({ page }) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Prospection").click();
  const open = () =>
    page
      .getByRole("button", { name: /Camille Laurent/ })
      .first()
      .click();
  await open();
  await page.getByText("WhatsApp", { exact: true }).click();
  await page.getByPlaceholder("+33…").fill("+33600000000");
  await expect(
    page.getByRole("link", { name: "Ouvrir WhatsApp" }),
  ).toHaveAttribute("href", /^https:\/\/wa.me\/33600000000\?text=Bonjour/);
  await page.getByLabel("Qualification").selectOption("Chaud");
  await open();
  await page.getByText("Pièces jointes", { exact: true }).click();
  await page.getByLabel("Joindre un fichier").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: await page.locator("aside h2").screenshot(),
  });
  await expect(page.locator("dialog")).toHaveCount(0);
  await open();
  await page.getByText("Pièces jointes", { exact: true }).click();
  await btn("Aperçu").click();
  await expect(page.getByAltText("Pièce jointe")).toBeVisible();
  await btn("Archiver").click();
  await btn("Activité").click();
  const file = page.waitForEvent("download");
  await btn("Sauvegarder en JSON").click();
  expect((await file).suggestedFilename()).toMatch(/json$/);
  await btn("Corbeille").click();
  await open();
  await btn("Restaurer").click();
  await expect(page.getByText("Camille Laurent")).toHaveCount(0);
});
test("Pilotage et préférences", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Affichage").click();
  await page.getByLabel("Indicateurs", { exact: true }).uncheck();
  await page.reload();
  await expect(page.locator(".metrics")).toBeHidden();
  await page.getByLabel("Réduire le menu").click();
  await page.getByRole("button", { name: "Pilotage" }).click();
  await page.locator(".histogram button").first().click();
  await page.locator("input[name=goal]").first().fill("500");
  await page.getByRole("button", { name: "Valider" }).first().click();
  await expect(page.getByText(/% de 500/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 850 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
});
test("Vitrine, tarifs et aperçu propriétaire", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/?welcome");
  await page.getByRole("button", { name: "Annuel", exact: true }).click();
  await expect(page.locator(".offers article").nth(1)).toContainText("190 €");
  for (const n of [1, 2, 3, 4, 0]) {
    await page.getByLabel("Langue").selectOption(String(n));
    await expect(page.locator(".launch")).toHaveAttribute(
      "dir",
      n === 4 ? "rtl" : "ltr",
    );
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
  }
  await page.getByRole("button", { name: "Explorer la démo" }).first().click();
  await page.locator(".mobile").click();
  await page.getByRole("button", { name: "Paramètres", exact: true }).click();
  await page.getByRole("button", { name: "Application", exact: true }).click();
  await page.getByRole("button", { name: "Abonnement" }).click();
  await expect(
    page.getByText("Espace propriétaire", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tester le paiement" }).first(),
  ).toBeDisabled();
  await page.getByLabel("Langue").selectOption("1");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("header h1")).toHaveText("Today");
});
test("Tâches par projet et filtre multiple du calendrier", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Projets");
  await page.getByText("Refonte du site web", { exact: true }).click();
  await click("+ Tâche");
  await page.getByLabel("Nom", { exact: true }).fill("Recette fonctionnelle");
  await click("Enregistrer");
  await click("Calendrier");
  const agenda = page.locator(".dashboard section").last();
  await click("Refonte du site web");
  await expect(agenda).toContainText("Recette fonctionnelle");
  await expect(agenda).not.toContainText("Envoyer la proposition");
  await click("Audit de performance");
  await expect(agenda).toContainText("Envoyer la proposition");
  await expect(agenda).toContainText("Recette fonctionnelle");
  await click("Refonte du site web");
  await expect(agenda).not.toContainText("Recette fonctionnelle");
});
for (const width of [390, 1440])
  test("Gantt, commentaires et temps " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/");
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    if (width === 390) await click("Menu");
    await click("Projets");
    await click("Gantt");
    await expect(page.locator(".dates span")).toHaveCount(14);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: "/tmp/planning-" + width + ".png",
      animations: "disabled",
    });
    await page.getByLabel("Période du Gantt").selectOption("7");
    await expect(page.locator(".dates span")).toHaveCount(7);
    await page.getByLabel("Projet du Gantt").selectOption("p0");
    await expect(page.locator(".subtask")).toHaveCount(1);
    await page.locator(".subtask .periodBar").click();
    await page.getByLabel("Temps en minutes").fill("45");
    await click("Ajouter du temps");
    await expect(page.locator(".workLog h3").first()).toContainText("00:45:00");
    await page
      .getByLabel("Commentaire", { exact: true })
      .fill("Validation reçue");
    await click("Commenter");
    await expect(page.locator(".workLog")).toContainText("Validation reçue");
    await click("Fermer");
    await page
      .locator(".trackLabel")
      .first()
      .getByText("Refonte du site web")
      .click();
    await expect(page.getByText("Temps cumulé · 00:45:00")).toBeVisible();
    await click("Modifier");
    await page.locator("[name=start]").fill("2035-02-10");
    await page.locator("[name=due]").fill("2035-02-01");
    await click("Enregistrer");
    await expect(page.getByRole("alert")).toContainText("date de début");
    await page.locator("[name=start]").fill("2035-01-20");
    await click("Enregistrer");
    await expect(page.locator("dialog")).toHaveCount(0);
  });

for (const width of [390, 1440])
  test("Vues et relances " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    async function contacts() {
      if (width === 390) await page.locator(".mobile").click();
      await btn("Contacts").click();
    }
    await contacts();
    await page.getByLabel("Trier les contacts").selectOption("score");
    await btn("À relancer").click();
    await page.locator(".toolbar input[placeholder]").fill("ines");
    await expect(page.locator(".line strong")).toHaveText("Inès Robert");
    await btn("Enregistrer la vue").click();
    await page.getByPlaceholder("Nom de la vue").fill("Suivi client");
    await btn("Sauvegarder").click();
    await page.reload();
    await contacts();
    await page.screenshot({
      animations: "disabled",
      path: "/tmp/contacts-" + width + ".png",
    });
    await btn("Suivi client").click();
    await expect(page.locator(".line strong")).toHaveText("Inès Robert");
    await expect(page.getByLabel("Trier les contacts")).toHaveValue("score");
    await page.locator(".toolbar input[placeholder]").fill("");
    await page.getByLabel("Sélectionner Camille Laurent").check();
    await page.getByLabel("Sélectionner Hugo Martin").check();
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await btn("Créer 2 tâches de relance").click();
    await expect(page.getByText("2 relances planifiées")).toBeVisible();
    await expect(page.getByLabel("Sélectionner Hugo Martin")).toHaveCount(0);
    await btn("Tous").click();
    await expect(page.getByText(/Tâche ouverte/)).toHaveCount(2);
    await page.getByLabel("Supprimer la vue Suivi client").click();
    await expect(btn("Suivi client")).toHaveCount(0);
  });

for (const width of [390, 1440])
  test("Automatisations " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const open = async () => {
      if (width === 390) await page.locator(".mobile").click();
      await btn("Automatisations").click();
    };
    await open();
    await btn("Nouvelle règle").click();
    await expect(page.locator(".flowMatches b")).toHaveCount(6);
    await page.getByLabel("Score minimum").fill("99");
    await expect(page.locator(".flowMatches b")).toHaveCount(0);
    await page.getByLabel("Score minimum").fill("60");
    await page.getByLabel("Délai en jours").fill("3");
    await page.getByLabel("Délai en jours").blur();
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    await page.screenshot({
      path: "/tmp/flow-" + width + ".png",
      fullPage: true,
      animations: "disabled",
    });
    await btn("Activer la règle").click();
    await expect(page.locator(".flowTask")).toHaveCount(6);
    await btn("Suspendre").click();
    await page.reload();
    await open();
    await btn("Réactiver").click();
    await expect(page.locator(".flowPreview strong")).toHaveText(
      "0 tâche à créer",
    );
    await btn("Activer la règle").click();
    await expect(page.locator(".flowTask")).toHaveCount(6);
    await page.locator(".flowTask").first().click();
    await expect(page.locator("dialog")).toContainText("Appeler le prospect");
  });

for (const width of [390, 1440])
  test("Client 360, tickets et prévisions " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/");
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const nav = async (name: string) => {
      if (width === 390) await page.locator(".mobile").click();
      await btn(name).click();
    };
    const snap = async (name: string) => {
      if (name === "simulation")
        await page
          .locator(".projection")
          .evaluate((e) => e.scrollIntoView({ block: "start" }));
      else await page.evaluate(() => window.scrollTo(0, 0));
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
      await page.screenshot({
        path: "/tmp/" + name + "-" + width + ".png",
        animations: "disabled",
      });
    };
    await nav("Contacts");
    await page.getByText("Camille Laurent", { exact: true }).click();
    await expect(page.locator(".customer")).toContainText("Relancer le devis");
    await btn("+ Ticket").click();
    await page
      .locator("dialog input[name=name]")
      .fill("Accès à l’espace client");
    await page
      .getByLabel("Description", { exact: true })
      .fill("Invitation expirée");
    await page.getByLabel("Urgent", { exact: true }).check();
    await btn("Enregistrer").click();
    await nav("Tickets");
    const status = page.getByLabel("Statut · Accès à l’espace client");
    await status.selectOption("En cours");
    await expect(status).toHaveValue("En cours");
    await snap("support");
    await page.getByLabel("Rechercher un ticket").fill("acces");
    await expect(status).toBeVisible();
    await page.getByLabel("Rechercher un ticket").fill("");
    await nav("Calendrier");
    await expect(
      page.getByText(/Accès à l’espace client/).first(),
    ).toBeVisible();
    await nav("Tickets");
    await status.selectOption("Résolu");
    await page.getByRole("button", { name: /Résolus 1/ }).click();
    await status.selectOption("En attente");
    await page.reload();
    await nav("Contacts");
    await page.getByText("Camille Laurent", { exact: true }).click();
    await btn("Tickets · 1").click();
    await expect(page.locator(".customer")).toContainText("En attente");
    await snap("client");
    await page.locator(".customer .cxItem").click();
    await expect(page.locator("dialog")).toContainText("Invitation expirée");
    await btn("Fermer").click();
    await nav("Pilotage");
    await page.locator(".projection input").fill("25");
    await expect(page.locator(".projection")).toContainText("+25 points");
    await page.locator(".projection").scrollIntoViewIfNeeded();
    await snap("simulation");
    await page
      .locator(".projection")
      .getByRole("button", { name: "Réinitialiser" })
      .click();
    await expect(page.locator(".projection input")).toHaveValue("0");
  });
