import {
  CategorySlot,
  InventoryMovementType,
  ProductColorFamily,
  ProductFit,
  ProductStatus,
  Role,
} from "@prisma/client";

import { prisma } from "@/server/db/prisma";

export interface InventoryTestFixtureContext {
  ownerId: string;
  ownerEmail: string;
  customerId: string;
  createVariant(options: {
    stock: number;
    threshold: number;
    status?: ProductStatus;
  }): Promise<{ id: string; sku: string }>;
  cleanup(): Promise<void>;
}

export async function createInventoryTestFixtures(
  runPrefix: string
): Promise<InventoryTestFixtureContext> {
  const createdUserIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdColorIds: string[] = [];
  const createdVariantIds: string[] = [];
  const createdSkus: string[] = [];
  let sequence = 0;

  async function createUser(role: Role): Promise<{ id: string; email: string }> {
    const user = await prisma.user.create({
      data: { email: `${runPrefix}_${role}_${createdUserIds.length}@test.local`, role },
      select: { id: true, email: true },
    });
    createdUserIds.push(user.id);
    return user;
  }

  const [owner, customer] = await Promise.all([createUser(Role.OWNER), createUser(Role.CUSTOMER)]);
  const [collection, category] = await Promise.all([
    prisma.collection.create({
      data: {
        slug: `${runPrefix}_collection`,
        name: "Inventory Test Collection",
        tagline: "Inventory tests",
        focus: "Testing",
        description: "Temporary collection for inventory tests.",
        accentColor: "#111111",
        heroImage: "/images/test.jpg",
      },
      select: { id: true },
    }),
    prisma.category.create({
      data: {
        slug: `${runPrefix}_category`,
        name: "Inventory Test Category",
        slot: CategorySlot.TOP,
      },
      select: { id: true },
    }),
  ]);

  async function createVariant(options: {
    stock: number;
    threshold: number;
    status?: ProductStatus;
  }): Promise<{ id: string; sku: string }> {
    sequence += 1;
    const sku = `${runPrefix}_sku_${sequence}`;
    const product = await prisma.product.create({
      data: {
        slug: `${runPrefix}_product_${sequence}`,
        name: `Inventory Test Product ${sequence}`,
        price: 100_000,
        description: "Temporary inventory service fixture.",
        status: options.status ?? ProductStatus.ACTIVE,
        fit: ProductFit.REGULAR,
        material: "Cotton",
        styleTags: ["test"],
        specifications: {},
        collectionId: collection.id,
        categoryId: category.id,
      },
      select: { id: true },
    });
    createdProductIds.push(product.id);
    const color = await prisma.productColor.create({
      data: {
        productId: product.id,
        name: `Color ${sequence}`,
        swatchHex: "#111111",
        family: ProductColorFamily.NEUTRAL,
      },
      select: { id: true },
    });
    createdColorIds.push(color.id);
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        colorId: color.id,
        size: "M",
        sku,
        stock: options.stock,
        lowStockThreshold: options.threshold,
      },
      select: { id: true },
    });
    createdVariantIds.push(variant.id);
    createdSkus.push(sku);
    if (options.stock > 0) {
      await prisma.inventoryMovement.create({
        data: {
          variantId: variant.id,
          type: InventoryMovementType.INITIAL,
          delta: options.stock,
          reason: "Inventory integration opening stock.",
        },
      });
    }
    return { id: variant.id, sku };
  }

  async function cleanup(): Promise<void> {
    await prisma.auditLog.deleteMany({ where: { entity: { in: createdSkus } } });
    await prisma.inventoryMovement.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.productVariant.deleteMany({ where: { id: { in: createdVariantIds } } });
    await prisma.productColor.deleteMany({ where: { id: { in: createdColorIds } } });
    await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
    await prisma.collection.deleteMany({ where: { id: collection.id } });
    await prisma.category.deleteMany({ where: { id: category.id } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.$disconnect();
  }

  return {
    ownerId: owner.id,
    ownerEmail: owner.email,
    customerId: customer.id,
    createVariant,
    cleanup,
  };
}
