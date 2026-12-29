import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { isAdminPath, sanitizeAuthCallbackUrl } from "@/models/domain/authPortalRules";

export default auth((request) => {
  const { nextUrl } = request;
  const pathname = nextUrl.pathname;
  const session = request.auth;
  const rawCallbackUrl = nextUrl.searchParams.get("callbackUrl");

  if (pathname === "/admin/login") {
    if (session?.user?.role === "OWNER") {
      const target = sanitizeAuthCallbackUrl(rawCallbackUrl, "admin");
      return NextResponse.redirect(new URL(target, nextUrl));
    }
    return NextResponse.next();
  }

  if (pathname === "/login" || pathname === "/register") {
    if (session?.user?.role === "CUSTOMER") {
      const target = rawCallbackUrl
        ? sanitizeAuthCallbackUrl(rawCallbackUrl, "customer")
        : "/account";
      return NextResponse.redirect(new URL(target, nextUrl));
    }
    return NextResponse.next();
  }

  if (pathname === "/admin/login") {
    if (session?.user?.role === "OWNER") {
      const target = sanitizeAuthCallbackUrl(rawCallbackUrl, "admin");
      return NextResponse.redirect(new URL(target, nextUrl));
    }
    return NextResponse.next();
  }

  if (pathname === "/login" || pathname === "/register") {
    if (session?.user?.role === "CUSTOMER") {
      const target = rawCallbackUrl
        ? sanitizeAuthCallbackUrl(rawCallbackUrl, "customer")
        : "/account";
      return NextResponse.redirect(new URL(target, nextUrl));
    }
    return NextResponse.next();
  }

  if (!session?.user) {
    const loginPath = isAdminPath(pathname) ? "/admin/login" : "/login";
    const loginUrl = new URL(loginPath, nextUrl);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminPath(pathname) && session.user.role !== "OWNER") {
    return NextResponse.redirect(new URL("/account", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/login", "/register"],
};
