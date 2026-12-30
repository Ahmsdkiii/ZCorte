import "server-only";

import { ProductStatus } from "@prisma/client";

import type { DbProductRecord } from "@/models/types/product";
import { prisma } from "@/server/db/prisma";
import { PRODUCT_DETAIL_SELECT, type DbClient } from "@/server/repositories/product.repository";

export const outfitRepository = {
  async findCandidates(
    baseProductId: string,
    client: DbClient = prisma
  ): Promise<DbProductRecord[]> {
    return client.product.findMany({
      where: {
        id: { not: baseProductId },
        status: ProductStatus.ACTIVE,
        collection: { isActive: true },
        variants: { some: { stock: { gt: 0 } } },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      select: PRODUCT_DETAIL_SELECT,
    });
  },
};
