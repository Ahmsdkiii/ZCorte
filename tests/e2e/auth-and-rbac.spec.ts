import { expect, test } from "@playwright/test";

test.describe("Separated login portals & RBAC", () => {
  test("redirects unauthenticated /admin access to /admin/login", async ({ page }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/admin\/login\?callbackUrl=%2Fadmin/);
    await expect(page.getByRole("heading", { name: /OWNER SIGN IN/i })).toBeVisible();
  });

  test("rejects owner credentials on customer /login portal", async ({ page }) => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.getByLabel(/EMAIL ADDRESS/i).fill("owner@zcorte.local");
    await page.getByLabel(/PASSWORD/i).fill("OwnerDemoPassword123!");
    await page.getByRole("button", { name: /SIGN IN TO ACCOUNT/i }).click();

    await expect(page.getByRole("alert").first()).toContainText("/admin/login");
  });

  test("signs in as Owner through /admin/login and reaches /admin", async ({ page }) => {
    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /OWNER DEMO/i }).click();
    await page.getByRole("button", { name: /ENTER COMMAND CENTER/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
  });
});
