import "server-only";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";

export type PublicRateLimitScope = "product-search" | "ai-assistant-chat";

const PUBLIC_RATE_LIMITS: Record<PublicRateLimitScope, { limit: number; windowMs: number }> = {
  "product-search": { limit: 30, windowMs: 60 * 1000 },
  "ai-assistant-chat": { limit: 20, windowMs: 60 * 60 * 1000 },
};

function buildPublicRateLimitKey(scope: PublicRateLimitScope, ip: string): string {
  const digest = createHash("sha256").update(`${scope}:${ip.trim()}`).digest("hex");
  return `public:${scope}:${digest}`;
}

async function resolveRequestIp(ipOverride?: string): Promise<string> {
  const trimmed = ipOverride?.trim();
  if (trimmed) return trimmed;
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || requestHeaders.get("x-real-ip")?.trim() || "unknown";
}

export async function assertPublicRateLimit(
  scope: PublicRateLimitScope,
  ipOverride?: string
): Promise<void> {
  const ip = await resolveRequestIp(ipOverride);
  const key = buildPublicRateLimitKey(scope, ip);
  const policy = PUBLIC_RATE_LIMITS[scope];

  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "rate_limit_buckets" ("key", "windowStart", "count", "updatedAt")
    VALUES (${key}, CURRENT_TIMESTAMP, 1, CURRENT_TIMESTAMP)
    ON CONFLICT ("key") DO UPDATE SET
      "windowStart" = CASE
        WHEN EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - "rate_limit_buckets"."windowStart")) * 1000 >= ${policy.windowMs}
        THEN CURRENT_TIMESTAMP
        ELSE "rate_limit_buckets"."windowStart"
      END,
      "count" = CASE
        WHEN EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - "rate_limit_buckets"."windowStart")) * 1000 >= ${policy.windowMs}
        THEN 1
        ELSE "rate_limit_buckets"."count" + 1
      END,
      "updatedAt" = CURRENT_TIMESTAMP
    RETURNING "count"
  `;

  const count = rows[0]?.count;
  if (typeof count !== "number") {
    throw new AppError("INTERNAL_ERROR", "Unable to verify request limits.");
  }

  if (count > policy.limit) {
    throw new AppError("RATE_LIMITED", "Too many requests. Please try again later.");
  }
}
