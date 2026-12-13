import { randomUUID } from "node:crypto";

import {
  CategorySlot,
  ProductColorFamily,
  ProductFit,
  ProductImageView,
  ProductStatus,
  Role,
} from "@prisma/client";

import { prisma } from "@/server/db/prisma";

export interface TestUserRecord {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

export interface TestVariantRecord {
  variantId: string;
  productId: string;
  colorId: string;
  imageId: string;
  slug: string;
  sku: string;
  price: number;
  stock: number;
  status: ProductStatus;
}

interface CreatedRecords {
  runPrefix: string;
  sequence: number;
  userIds: string[];
  productIds: string[];
  colorIds: string[];
  imageIds: string[];
  variantIds: string[];
  collectionId: string | null;
  categoryId: string | null;
}

const state: CreatedRecords = {
  runPrefix: `__test_cart_${randomUUID()}`,
  sequence: 0,
  userIds: [],
  productIds: [],
  colorIds: [],
  imageIds: [],
  variantIds: [],
  collectionId: null,
  categoryId: null,
};

export const TEST_RUN_PREFIX = state.runPrefix;

function nextSeq(): number {
  state.sequence += 1;
  return state.sequence;
}

async function ensureTaxonomy(): Promise<{ collectionId: string; categoryId: string }> {
  if (!state.collectionId) {
    const collection = await prisma.collection.create({
      data: {
        slug: `${state.runPrefix}_collection`,
        name: "Test Collection",
        tagline: "Integration test collection",
        focus: "Testing",
        description: "Temporary collection for cart integration tests",
        accentColor: "#000000",
        heroImage: "/images/test-hero.jpg",
        isActive: true,
      },
      select: { id: true },
    });
    state.collectionId = collection.id;
  }

  if (!state.categoryId) {
    const category = await prisma.category.create({
      data: {
        slug: `${state.runPrefix}_category`,
        name: "Test Category",
        slot: CategorySlot.TOP,
      },
      select: { id: true },
    });
    state.categoryId = category.id;
  }

  return { collectionId: state.collectionId, categoryId: state.categoryId };
}

export async function createTestUser(label: string): Promise<TestUserRecord> {
  const email = `${state.runPrefix}_${label}@test.local`;
  const user = await prisma.user.create({
    data: {
      email,
      name: `Test User ${label.toUpperCase()}`,
      role: Role.CUSTOMER,
    },
    select: { id: true, email: true, name: true, role: true },
  });
  state.userIds.push(user.id);
  return {
    userId: user.id,
    email: user.email,
    name: user.name ?? `Test User ${label.toUpperCase()}`,
    role: user.role,
  };
}

async function createProductRecord(
  seq: number,
  slug: string,
  price: number,
  status: ProductStatus
): Promise<string> {
  const { collectionId, categoryId } = await ensureTaxonomy();
  const product = await prisma.product.create({
    data: {
      slug,
      name: `Test Garment ${seq}`,
      price,
      description: "Temporary product for cart integration tests",
      status,
      fit: ProductFit.REGULAR,
      material: "Cotton",
      styleTags: ["test"],
      specifications: {},
      collectionId,
      categoryId,
    },
    select: { id: true },
  });
  state.productIds.push(product.id);
  return product.id;
}

async function createColorWithImage(
  productId: string,
  seq: number,
  slug: string
): Promise<{ colorId: string; imageId: string }> {
  const color = await prisma.productColor.create({
    data: {
      productId,
      name: `Obsidian ${seq}`,
      swatchHex: "#111111",
      family: ProductColorFamily.NEUTRAL,
    },
    select: { id: true },
  });
  state.colorIds.push(color.id);

  const image = await prisma.productImage.create({
    data: {
      colorId: color.id,
      url: `/images/${slug}-front.jpg`,
      view: ProductImageView.FRONT,
      altText: `Front view of ${slug}`,
      sortOrder: 0,
    },
    select: { id: true },
  });
  state.imageIds.push(image.id);

  return { colorId: color.id, imageId: image.id };
}

export async function createTestVariant(options: {
  stock: number;
  status?: ProductStatus;
  price?: number;
  size?: string | null;
}): Promise<TestVariantRecord> {
  const seq = nextSeq();
  const status = options.status ?? ProductStatus.ACTIVE;
  const price = options.price ?? 250_000;
  const slug = `${state.runPrefix}_product_${seq}`;
  const sku = `${state.runPrefix}_sku_${seq}`;
  const productId = await createProductRecord(seq, slug, price, status);
  const { colorId, imageId } = await createColorWithImage(productId, seq, slug);

  const variant = await prisma.productVariant.create({
    data: {
      productId,
      colorId,
      size: options.size === undefined ? "M" : options.size,
      sku,
      stock: options.stock,
    },
    select: { id: true },
  });
  state.variantIds.push(variant.id);

  return {
    variantId: variant.id,
    productId,
    colorId,
    imageId,
    slug,
    sku,
    price,
    stock: options.stock,
    status,
  };
}

export async function cleanupTestData(): Promise<void> {
  try {
    if (state.userIds.length > 0) {
      await prisma.cartItem.deleteMany({ where: { cart: { userId: { in: state.userIds } } } });
      await prisma.cart.deleteMany({ where: { userId: { in: state.userIds } } });
    }
    if (state.variantIds.length > 0) {
      await prisma.productVariant.deleteMany({ where: { id: { in: state.variantIds } } });
    }
    if (state.imageIds.length > 0) {
      await prisma.productImage.deleteMany({ where: { id: { in: state.imageIds } } });
    }
    if (state.colorIds.length > 0) {
      await prisma.productColor.deleteMany({ where: { id: { in: state.colorIds } } });
    }
    if (state.productIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: state.productIds } } });
    }
    if (state.collectionId) {
      await prisma.collection.deleteMany({ where: { id: state.collectionId } });
    }
    if (state.categoryId) {
      await prisma.category.deleteMany({ where: { id: state.categoryId } });
    }
    if (state.userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: state.userIds } } });
    }
  } finally {
    await prisma.$disconnect();
  }
}
