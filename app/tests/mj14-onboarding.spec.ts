import { test, expect } from "@playwright/test";

test("Onboarding page never exposes invitation controls to an unauthenticated browser", async ({ page }) => {
  await page.goto("/reverseing/auth/onboarding/");
  await expect(page.getByRole("button", { name: "Aceptar invitación" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Registrar invitación pendiente" })).toHaveCount(0);
});

test("Invitation API rejects cross-origin requests before any mutation", async ({ request }) => {
  const response = await request.post("/reverseing/api/onboarding/invite/", {
    data: {
      businessId: "00000000-0000-4000-8000-000000000001",
      branchId: "00000000-0000-4000-8000-000000000002",
      userId: "00000000-0000-4000-8000-000000000003",
      roleCode: "administrador"
    },
    headers: { origin: "https://evil.example" }
  });
  expect(response.status()).toBe(403);
});

test("Invitation acceptance API rejects invalid or cross-origin requests", async ({ request }) => {
  const response = await request.post("/reverseing/api/onboarding/accept/", {
    data: { membershipId: "00000000-0000-4000-8000-000000000001" },
    headers: { origin: "https://evil.example" }
  });
  expect(response.status()).toBe(403);
});
