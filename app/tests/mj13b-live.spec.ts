import { test, expect } from "@playwright/test";

test("MJ13B live workspace never exposes customer editor without an authorized session", async ({ page }) => {
  await page.goto("/reverseing/auth/workspace/");
  await expect(page.getByRole("heading", { name: "Crear cliente" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Guardar" })).toHaveCount(0);
  await expect(page.getByText("AUDIT FIXTURE")).toHaveCount(0);
});

test("MJ13B REST endpoint fails closed on invalid scope and missing Origin", async ({ request }) => {
  const invalid = await request.get("/reverseing/api/persist/clientes/?businessId=bad&branchId=bad");
  expect(invalid.status()).toBe(400);
  const post = await request.post("/reverseing/api/persist/clientes/", {
    data: {
      businessId: "00000000-0000-4000-8000-000000000001",
      branchId: "00000000-0000-4000-8000-000000000002",
      full_name: "SHOULD NOT WRITE",
      phone: "5550001234"
    },
    headers: { origin: "https://untrusted.example" }
  });
  expect(post.status()).toBe(403);
});
