import { CategorySlot, ProductColorFamily, ProductFit, ProductStatus } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const databaseState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide both database URLs directly.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error(
      "DATABASE_URL_TEST must be configured for outfit repository integration tests."
    );
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
});

void databaseState;
vi.mock("server-only", () => ({}));

import { prisma } from "@/server/db/prisma";
import { outfitRepository } from "@/server/repositories/outfit.repository";

const runPrefix = `__test_outfit_${Date.now()}`;
const createdProductIds: string[] = [];
const createdColorIds: string[] = [];
const createdVariantIds: string[] = [];
const createdCollectionIds: string[] = [];
let createdCategoryId: string | undefined;
let sequence = 0;

async function createCollection(isActive: boolean): Promise<string> {
  sequence += 1;
  const collection = await prisma.collection.create({
    data: {
      slug: `${runPrefix}-collection-${sequence}`,
      name: `Outfit test collection ${sequence}`,
      tagline: "Outfit repository tests",
      focus: "Testing",
      description: "Temporary collection for outfit repository tests.",
      accentColor: "#111111",
      heroImage: "/images/test.jpg",
      isActive,
    },
    select: { id: true },
  });
  createdCollectionIds.push(collection.id);
  return collection.id;
}

async function createCategory(): Promise<string> {
  const category = await prisma.category.create({
    data: {
      slug: `${runPrefix}-category`,
      name: "Outfit Test Category",
      slot: CategorySlot.TOP,
    },
    select: { id: true },
  });
  createdCategoryId = category.id;
  return category.id;
}

interface ProductFixtureOptions {
  collectionId: string;
  categoryId: string;
  status: ProductStatus;
  stock: number;
}

async function createProductRecord(
  options: ProductFixtureOptions,
  productNumber: number
): Promise<string> {
  const product = await prisma.product.create({
    data: {
      slug: `${runPrefix}-product-${productNumber}`,
      name: `Outfit Test Product ${productNumber}`,
      price: 100_000,
      description: "Temporary outfit repository fixture.",
      status: options.status,
      fit: ProductFit.REGULAR,
      material: "Cotton",
      styleTags: ["test"],
      specifications: {},
      collectionId: options.collectionId,
      categoryId: options.categoryId,
    },
    select: { id: true },
  });
  createdProductIds.push(product.id);
  return product.id;
}

async function createColorRecord(productId: string, productNumber: number): Promise<string> {
  const color = await prisma.productColor.create({
    data: {
      productId,
      name: `Graphite ${productNumber}`,
      swatchHex: "#343939",
      family: ProductColorFamily.NEUTRAL,
    },
    select: { id: true },
  });
  createdColorIds.push(color.id);
  return color.id;
}

async function createVariantRecord(
  productId: string,
  colorId: string,
  productNumber: number,
  stock: number
): Promise<void> {
  const variant = await prisma.productVariant.create({
    data: {
      productId,
      colorId,
      size: "M",
      sku: `${runPrefix}-sku-${productNumber}`,
      stock,
    },
    select: { id: true },
  });
  createdVariantIds.push(variant.id);
}

async function createProduct(options: ProductFixtureOptions): Promise<string> {
  sequence += 1;
  const productId = await createProductRecord(options, sequence);
  const colorId = await createColorRecord(productId, sequence);
  await createVariantRecord(productId, colorId, sequence, options.stock);
  return productId;
}

async function cleanup(): Promise<void> {
  await prisma.productVariant.deleteMany({ where: { id: { in: createdVariantIds } } });
  await prisma.productColor.deleteMany({ where: { id: { in: createdColorIds } } });
  await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
  await prisma.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
  if (createdCategoryId) {
    await prisma.category.deleteMany({ where: { id: createdCategoryId } });
  }
  await prisma.$disconnect();
}

describe.skipIf(process.env.NODE_ENV === "production")("outfit repository integration", () => {
  let baseProductId: string;
  let draftProductId: string;
  let soldOutProductId: string;
  let availableProductId: string;
  let inactiveCollectionProductId: string;

  async function createFixtures(): Promise<void> {
    const activeCollectionId = await createCollection(true);
    const inactiveCollectionId = await createCollection(false);
    const categoryId = await createCategory();
    baseProductId = await createProduct({
      collectionId: activeCollectionId,
      categoryId,
      status: ProductStatus.ACTIVE,
      stock: 3,
    });
    draftProductId = await createProduct({
      collectionId: activeCollectionId,
      categoryId,
      status: ProductStatus.DRAFT,
      stock: 3,
    });
    soldOutProductId = await createProduct({
      collectionId: activeCollectionId,
      categoryId,
      status: ProductStatus.ACTIVE,
      stock: 0,
    });
    availableProductId = await createProduct({
      collectionId: activeCollectionId,
      categoryId,
      status: ProductStatus.ACTIVE,
      stock: 3,
    });
    inactiveCollectionProductId = await createProduct({
      collectionId: inactiveCollectionId,
      categoryId,
      status: ProductStatus.ACTIVE,
      stock: 3,
    });
  }

  beforeAll(createFixtures);

  afterAll(cleanup);

  it("returns only active, stocked products from active collections except the base product", async () => {
    const fixtureIds = new Set([
      baseProductId,
      draftProductId,
      soldOutProductId,
      availableProductId,
      inactiveCollectionProductId,
    ]);

    const rows = await outfitRepository.findCandidates(baseProductId);
    const returnedFixtureIds = rows
      .filter((row) => fixtureIds.has(row.id))
      .map((row) => row.id)
      .sort();

    expect(returnedFixtureIds).toEqual([availableProductId]);
    const availableProduct = rows.find((row) => row.id === availableProductId);
    expect(availableProduct?.styleTags).toEqual(["test"]);
    expect(availableProduct?.colors[0]?.family).toBe(ProductColorFamily.NEUTRAL);
  });
});
