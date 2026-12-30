import "server-only";

import { ProductStatus, Prisma } from "@prisma/client";

import { prisma } from "@/server/db/prisma";

const SIZE_RECOMMENDATION_SELECT = {
  id: true,
  status: true,
  sizeChart: {
    select: {
      rows: {
        orderBy: { size: "asc" as const },
        select: {
          size: true,
          minHeight: true,
          maxHeight: true,
          minWeight: true,
          maxWeight: true,
        },
      },
    },
  },
  colors: {
    orderBy: { id: "asc" as const },
    select: {
      name: true,
      variants: {
        orderBy: { id: "asc" as const },
        select: { size: true, stock: true },
      },
    },
  },
} satisfies Prisma.ProductSelect;

export type SizeRecommendationRecord = Prisma.ProductGetPayload<{
  select: typeof SIZE_RECOMMENDATION_SELECT;
}>;

export interface SizeChartRowRecord {
  size: string;
  minHeight: number | null;
  maxHeight: number | null;
  minWeight: number | null;
  maxWeight: number | null;
}

export async function findSizeRecommendationProduct(
  productId: string
): Promise<SizeRecommendationRecord | null> {
  return prisma.product.findFirst({
    where: {
      id: productId,
      status: ProductStatus.ACTIVE,
      collection: { isActive: true },
    },
    select: SIZE_RECOMMENDATION_SELECT,
  });
}
