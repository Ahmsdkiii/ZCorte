import { CategorySlot, ProductColorFamily, ProductFit, ProductStatus } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const databaseState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for wishlist/size integration tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
});

void databaseState;
vi.mock("server-only", () => ({}));

import { prisma } from "@/server/db/prisma";
import { sizeService } from "@/server/services/size.service";
import { toggleWishlistForUser } from "@/server/services/wishlist.service";

const runPrefix = `__test_wishlist_size_${Date.now()}`;
const createdUserIds: string[] = [];
const createdProductIds: string[] = [];
const createdColorIds: string[] = [];
const createdVariantIds: string[] = [];
let collectionId: string;
let categoryId: string;

async function createFixtures(): Promise<void> {
  const collection = await prisma.collection.create({
    data: {
      slug: `${runPrefix}-collection`,
      name: "Wishlist Size Test Collection",
      tagline: "Integration test collection",
      focus: "Testing",
      description: "Temporary collection for wishlist and size tests.",
      accentColor: "#111111",
      heroImage: "/images/test.jpg",
      isActive: true,
    },
    select: { id: true },
  });
  collectionId = collection.id;

  const category = await prisma.category.create({
    data: {
      slug: `${runPrefix}-category`,
      name: "Wishlist Size Test Category",
      slot: CategorySlot.TOP,
    },
    select: { id: true },
  });
  categoryId = category.id;

  const product = await prisma.product.create({
    data: {
      slug: `${runPrefix}-product`,
      name: "Wishlist Size Test Product",
      price: 250_000,
      description: "Temporary product for integration tests.",
      status: ProductStatus.ACTIVE,
      fit: ProductFit.REGULAR,
      material: "Cotton",
      styleTags: ["test"],
      specifications: {},
      collectionId,
      categoryId,
      sizeChart: {
        create: {
          rows: {
            create: [
              { size: "S", minHeight: 155, maxHeight: 168, minWeight: 48, maxWeight: 62 },
              { size: "M", minHeight: 166, maxHeight: 176, minWeight: 60, maxWeight: 73 },
              { size: "L", minHeight: 174, maxHeight: 184, minWeight: 71, maxWeight: 85 },
            ],
          },
        },
      },
    },
    select: { id: true },
  });
  createdProductIds.push(product.id);

  const color = await prisma.productColor.create({
    data: {
      productId: product.id,
      name: "Black",
      swatchHex: "#111111",
      family: ProductColorFamily.NEUTRAL,
    },
    select: { id: true },
  });
  createdColorIds.push(color.id);

  for (const [size, stock] of [
    ["S", 0],
    ["M", 3],
    ["L", 1],
  ] as const) {
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        colorId: color.id,
        size,
        sku: `${runPrefix}-${size}`,
        stock,
      },
      select: { id: true },
    });
    createdVariantIds.push(variant.id);
  }

  for (const label of ["a", "b"]) {
    const user = await prisma.user.create({
      data: { email: `${runPrefix}-${label}@test.local`, name: `Test ${label}` },
      select: { id: true },
    });
    createdUserIds.push(user.id);
  }
}

async function cleanup(): Promise<void> {
  await prisma.wishlistItem.deleteMany({ where: { userId: { in: createdUserIds } } });
  await prisma.productVariant.deleteMany({ where: { id: { in: createdVariantIds } } });
  await prisma.productColor.deleteMany({ where: { id: { in: createdColorIds } } });
  await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.collection.deleteMany({ where: { id: collectionId } });
  await prisma.category.deleteMany({ where: { id: categoryId } });
  await prisma.$disconnect();
}

describe("wishlist and smart size PostgreSQL integration", () => {
  beforeAll(createFixtures);
  afterAll(cleanup);

  it("isolates wishlist rows by customer ownership", async () => {
    const userA = createdUserIds.at(0);
    const userB = createdUserIds.at(1);
    const product = createdProductIds.at(0);
    if (!userA || !userB || !product) throw new Error("Expected wishlist fixtures.");

    await expect(toggleWishlistForUser(userA, product)).resolves.toEqual({
      wishlisted: true,
      productId: product,
    });

    const userAItems = await prisma.wishlistItem.findMany({ where: { userId: userA } });
    const userBItems = await prisma.wishlistItem.findMany({ where: { userId: userB } });
    expect(userAItems).toHaveLength(1);
    expect(userBItems).toHaveLength(0);

    await expect(toggleWishlistForUser(userB, product)).resolves.toEqual({
      wishlisted: true,
      productId: product,
    });
    await toggleWishlistForUser(userA, product);

    expect(await prisma.wishlistItem.count({ where: { userId: userA } })).toBe(0);
    expect(await prisma.wishlistItem.count({ where: { userId: userB } })).toBe(1);
  });

  it("uses PostgreSQL size chart and live variant stock", async () => {
    const product = createdProductIds.at(0);
    if (!product) throw new Error("Expected size fixtures.");

    const result = await sizeService.recommend({
      productId: product,
      colorName: "black",
      heightCm: 172,
      weightKg: 68,
      fitPreference: "regular",
    });

    expect(result.kind).toBe("recommended");
    expect(result.recommendedSize).toBe("M");
    expect(result.isRecommendedInStock).toBe(true);
  });
});
