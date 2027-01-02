import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

type AuditDbClient = PrismaClient | TransactionClient;

export interface CreateWebAuditLogInput {
  actorUserId: string;
  action: string;
  entity: string;
  metadata: Prisma.InputJsonValue;
}

export const auditRepository = {
  createWebLog(data: CreateWebAuditLogInput, db: AuditDbClient = prisma) {
    return db.auditLog.create({
      data: {
        actorUserId: data.actorUserId,
        channel: "WEB",
        action: data.action,
        entity: data.entity,
        metadata: data.metadata,
      },
      select: { id: true },
    });
  },

  listRecent(limit = 100, db: AuditDbClient = prisma) {
    return db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        actor: { select: { name: true, email: true } },
      },
    });
  },
};
