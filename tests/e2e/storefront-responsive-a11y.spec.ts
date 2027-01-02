import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const VIEWPORTS = [320, 390, 768, 1024, 1440] as const;
const PUBLIC_ROUTES = ["/", "/shop", "/about", "/login", "/admin/login"] as const;

test.describe("Storefront responsive & WCAG 2.2 AA audit", () => {
  for (const width of VIEWPORTS) {
    test(`has zero horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });

      for (const route of PUBLIC_ROUTES) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `Overflow on ${route} at ${width}px`).toBeLessThanOrEqual(1);
      }
    });
  }

  test("passes axe-core WCAG 2.2 AA with zero serious/critical violations", async ({ page }) => {
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical"
      );
      expect(severe, `Severe a11y violations on ${route}`).toEqual([]);
    }
  });
});
