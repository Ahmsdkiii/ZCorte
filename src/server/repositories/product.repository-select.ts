import { Prisma, ProductStatus } from "@prisma/client";

export const PRODUCT_DETAIL_SELECT = {
  id: true,
  slug: true,
  name: true,
  price: true,
  description: true,
  featured: true,
  fit: true,
  material: true,
  specifications: true,
  styleTags: true,
  collection: { select: { slug: true } },
  category: { select: { slug: true } },
  colors: {
    orderBy: { id: "asc" as const },
    select: {
      id: true,
      name: true,
      swatchHex: true,
      family: true,
      images: {
        orderBy: { sortOrder: "asc" as const },
        select: { url: true, view: true, sortOrder: true },
      },
      variants: {
        orderBy: { id: "asc" as const },
        select: { id: true, size: true, stock: true },
      },
    },
  },
  relationsFrom: {
    where: { targetProduct: { status: ProductStatus.ACTIVE } },
    orderBy: { sortOrder: "asc" as const },
    select: {
      sortOrder: true,
      targetProduct: { select: { slug: true, status: true } },
    },
  },
} satisfies Prisma.ProductSelect;
