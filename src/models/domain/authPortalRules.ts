export type AuthPortal = "customer" | "admin";
export type AuthRoleValue = "CUSTOMER" | "OWNER";

const PORTAL_ROLE_MAP: Record<AuthPortal, AuthRoleValue> = {
  customer: "CUSTOMER",
  admin: "OWNER",
};

const PORTAL_MISMATCH_MESSAGE: Record<AuthPortal, string> = {
  customer: "Owner accounts must sign in through the Owner Studio portal (/admin/login).",
  admin: "Access denied. This portal is restricted to Store Owners.",
};

function extractPathname(pathWithQuery: string): string {
  const queryIndex = pathWithQuery.search(/[?#]/);
  return queryIndex === -1 ? pathWithQuery : pathWithQuery.slice(0, queryIndex);
}

export function parseAuthPortal(value: unknown): AuthPortal | null {
  if (value === "customer" || value === "admin") {
    return value;
  }
  return null;
}

export function isPortalAllowedForRole(portal: AuthPortal, role: AuthRoleValue): boolean {
  return PORTAL_ROLE_MAP[portal] === role;
}

export function getPortalMismatchMessage(portal: AuthPortal): string {
  return PORTAL_MISMATCH_MESSAGE[portal];
}

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function sanitizeAuthCallbackUrl(
  rawUrl: string | null | undefined,
  portal: AuthPortal
): string {
  const fallback = portal === "admin" ? "/admin" : "/";
  if (!rawUrl) return fallback;

  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  const pathname = extractPathname(trimmed);

  if (portal === "admin") {
    if (!isAdminPath(pathname) || pathname === "/admin/login") {
      return "/admin";
    }
    return trimmed;
  }

  if (isAdminPath(pathname) || pathname === "/login" || pathname === "/register") {
    return "/";
  }

  return trimmed;
}
