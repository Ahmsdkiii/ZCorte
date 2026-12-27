import { describe, expect, it } from "vitest";

import {
  getPortalMismatchMessage,
  isAdminPath,
  isPortalAllowedForRole,
  parseAuthPortal,
  sanitizeAuthCallbackUrl,
} from "@/models/domain/authPortalRules";

describe("authPortalRules", () => {
  it("parses valid portal identifiers and rejects invalid values", () => {
    expect(parseAuthPortal("customer")).toBe("customer");
    expect(parseAuthPortal("admin")).toBe("admin");
    expect(parseAuthPortal("owner")).toBeNull();
    expect(parseAuthPortal(undefined)).toBeNull();
  });

  it("enforces strict role separation per portal", () => {
    expect(isPortalAllowedForRole("customer", "CUSTOMER")).toBe(true);
    expect(isPortalAllowedForRole("customer", "OWNER")).toBe(false);
    expect(isPortalAllowedForRole("admin", "OWNER")).toBe(true);
    expect(isPortalAllowedForRole("admin", "CUSTOMER")).toBe(false);
  });

  it("returns clear mismatch messages for cross-portal attempts", () => {
    expect(getPortalMismatchMessage("customer")).toContain("/admin/login");
    expect(getPortalMismatchMessage("admin")).toContain("Store Owners");
  });

  it("identifies admin paths accurately", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/inventory")).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath("/account")).toBe(false);
  });

  it("sanitizes callbackUrl for admin portal and prevents open redirects", () => {
    expect(sanitizeAuthCallbackUrl("/admin/inventory?tab=low", "admin")).toBe(
      "/admin/inventory?tab=low"
    );
    expect(sanitizeAuthCallbackUrl("/admin/login", "admin")).toBe("/admin");
    expect(sanitizeAuthCallbackUrl("/checkout", "admin")).toBe("/admin");
    expect(sanitizeAuthCallbackUrl("//evil.com", "admin")).toBe("/admin");
    expect(sanitizeAuthCallbackUrl("https://evil.com", "admin")).toBe("/admin");
  });

  it("sanitizes callbackUrl for customer portal and blocks admin or auth loops", () => {
    expect(sanitizeAuthCallbackUrl("/checkout", "customer")).toBe("/checkout");
    expect(sanitizeAuthCallbackUrl("/account/orders", "customer")).toBe("/account/orders");
    expect(sanitizeAuthCallbackUrl("/admin", "customer")).toBe("/");
    expect(sanitizeAuthCallbackUrl("/login", "customer")).toBe("/");
    expect(sanitizeAuthCallbackUrl("//evil.com", "customer")).toBe("/");
  });
});
