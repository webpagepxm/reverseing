import { expect, test } from "@playwright/test";

test("MJ-11B: login view fails closed without environment settings", async ({ page }) => {
  await page.goto("/reverseing/auth/login/");
  await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Conexión pendiente");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
});

test("MJ-11B: session page does not expose operations without configuration", async ({ page }) => {
  await page.goto("/reverseing/auth/session/");
  await expect(page.getByRole("heading", { name: "Acceso no configurado" })).toBeVisible();
});
