import { test, expect } from "@playwright/test";
for (const width of [390, 1440])
  test("Suivi " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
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
    await btn("+ Dossier").click();
    await create("Projet test");
    await nav();
    await btn("Dossiers").click();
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
    await page
      .locator("input[type=file]")
      .setInputFiles({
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
