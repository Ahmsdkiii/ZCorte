import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";

import { prisma } from "@/server/db/prisma";
import type { TransactionClient } from "@/server/db/transaction";

type AuditDbClient = PrismaClient | TransactionClient;

export interface CreateAuditLogInput {
  actorUserId?: string;
  action: string;
  entity: string;
  metadata: Prisma.InputJsonValue;
}

export const auditRepository = {
  createWebLog(data: CreateAuditLogInput & { actorUserId: string }, db: AuditDbClient = prisma) {
    return auditRepository.createLog({ ...data, channel: "WEB" }, db);
  },

  createSimulatorLog(data: CreateAuditLogInput, db: AuditDbClient = prisma) {
    return auditRepository.createLog({ ...data, channel: "SIMULATOR" }, db);
  },

  createLog(
    data: CreateAuditLogInput & { channel: "WEB" | "SIMULATOR" },
    db: AuditDbClient = prisma
  ) {
    return db.auditLog.create({
      data: {
        actorUserId: data.actorUserId,
        channel: data.channel,
        action: data.action,
        entity: data.entity,
        metadata: data.metadata,
      },
      select: { id: true },
    });
  },
};
