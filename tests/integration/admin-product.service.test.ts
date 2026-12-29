import { CategorySlot, InventoryMovementType, ProductStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import {
  archiveProduct,
  createProduct,
  updateProduct,
} from "@/server/services/admin-product.service";
import type { AdminProductInput } from "@/validators/admin-product.schema";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide database URLs directly.
    }
  }
  if (process.env.DATABASE_URL_TEST) process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { currentUser: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireRole: vi.fn(async (requiredRole: Role) => {
    if (!authState.currentUser) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    if (authState.currentUser.role !== requiredRole) {
      throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
    }
    return authState.currentUser;
  }),
}));

const runPrefix = `__test_admin_product_${Date.now()}`;
const createdProductIds: string[] = [];
const createdCollectionIds: string[] = [];
const createdUserIds: string[] = [];
let ownerId = "";
const createdCategoryIds: string[] = [];
let sequence = 0;

function nextName(): string {
  sequence += 1;
  return `Admin Product ${sequence}`;
}

async function createOwner(): Promise<void> {
  const owner = await prisma.user.create({
    data: {
      email: `${runPrefix}@test.local`,
      name: "Admin Test Owner",
      passwordHash: "test-password-hash",
      role: Role.OWNER,
    },
    select: { id: true },
  });
  ownerId = owner.id;
  createdUserIds.push(owner.id);
}

async function createTaxonomy(): Promise<{ collectionSlug: string; categorySlug: string }> {
  const collectionSlug = `${runPrefix}-collection-${sequence}`;
  const categorySlug = `${runPrefix}-category-${sequence}`;
  const [collection, category] = await Promise.all([
    prisma.collection.create({
      data: {
        slug: collectionSlug,
        name: "Admin Test Collection",
        tagline: "Admin test collection",
        focus: "Testing",
        description: "Temporary admin product collection.",
        accentColor: "#000000",
        heroImage: "/images/apex/campaign-main-0.jpeg",
        isActive: true,
      },
      select: { id: true },
    }),
    prisma.category.create({
      data: { slug: categorySlug, name: "Admin Test Category", slot: CategorySlot.TOP },
      select: { id: true },
    }),
  ]);
  createdCollectionIds.push(collection.id);
  createdCategoryIds.push(category.id);
  return { collectionSlug, categorySlug };
}

async function createInput(options?: {
  status?: "DRAFT" | "ACTIVE";
  sku?: string;
}): Promise<AdminProductInput> {
  const name = nextName();
  const taxonomy = await createTaxonomy();
  return {
    name,
    price: 450000,
    description: "A product created by the admin integration test.",
    ...taxonomy,
    material: "Organic cotton",
    fit: "REGULAR",
    styleTags: ["test"],
    specifications: { care: "Machine wash cold" },
    status: options?.status ?? "ACTIVE",
    featured: false,
    colors: [
      {
        name: "Olive",
        swatchHex: "#6B705C",
        family: "EARTH",
        images: [
          {
            url: "/images/products/movement-tee-olive-front.webp",
            view: "FRONT",
            altText: `${name} in olive`,
            sortOrder: 0,
          },
        ],
        variants: [
          {
            size: "M",
            sku: options?.sku ?? `${runPrefix}-sku-${sequence}`,
            stock: 10,
            lowStockThreshold: 5,
          },
        ],
      },
    ],
  };
}

async function expectAppErrorCode(action: Promise<unknown>, code: string): Promise<void> {
  await expect(action).rejects.toMatchObject({ code });
}

async function cleanup(): Promise<void> {
  await prisma.inventoryMovement.deleteMany({
    where: { variant: { productId: { in: createdProductIds } } },
  });
  await prisma.productVariant.deleteMany({ where: { productId: { in: createdProductIds } } });
  await prisma.productImage.deleteMany({
    where: { color: { productId: { in: createdProductIds } } },
  });
  await prisma.productColor.deleteMany({ where: { productId: { in: createdProductIds } } });
  await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
  await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
  await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
  await prisma.$disconnect();
}

describe.skipIf(process.env.NODE_ENV === "production")("admin product service integration", () => {
  beforeAll(async () => {
    await createOwner();
  });

  beforeEach(() => {
    authState.currentUser = {
      userId: ownerId,
      email: `${runPrefix}@test.local`,
      name: "Admin Test Owner",
      role: Role.OWNER,
    };
  });

  afterAll(cleanup);

  it("creates a product aggregate in one transaction", async () => {
    const input = await createInput();
    const product = await createProduct(input);
    createdProductIds.push(product.id);

    expect(product).toMatchObject({
      name: input.name,
      price: input.price,
      status: ProductStatus.ACTIVE,
    });
    expect(product.colors).toHaveLength(1);
    expect(product.colors[0]?.images).toHaveLength(1);
    expect(product.colors[0]?.variants).toMatchObject([
      { sku: input.colors[0]?.variants[0]?.sku, stock: 10 },
    ]);
    await expect(
      prisma.auditLog.findFirst({
        where: { actorUserId: ownerId, action: "PRODUCT_CREATED", entity: product.id },
      })
    ).resolves.toMatchObject({ channel: "WEB" });
  });

  it("updates the aggregate and removes unreferenced children", async () => {
    const input = await createInput();
    const created = await createProduct(input);
    createdProductIds.push(created.id);
    const color = created.colors[0];
    const variant = color?.variants[0];
    const originalColor = input.colors[0];
    const originalVariant = originalColor?.variants[0];
    if (!color || !variant || !originalColor || !originalVariant) {
      throw new Error("Create fixture did not return color and variant.");
    }

    const updatedInput: AdminProductInput = {
      ...input,
      id: created.id,
      name: `${input.name} Updated`,
      price: 500000,
      colors: [
        {
          ...originalColor,
          id: color.id,
          images: [],
          variants: [
            {
              ...originalVariant,
              id: variant.id,
              sku: `${runPrefix}-updated-sku`,
            },
          ],
        },
      ],
    };
    const updated = await updateProduct(created.id, updatedInput);

    expect(updated).toMatchObject({ name: `${input.name} Updated`, price: 500000 });
    expect(updated.colors[0]?.id).toBe(color.id);
    expect(updated.colors[0]?.images).toHaveLength(0);
    expect(updated.colors[0]?.variants[0]?.sku).toBe(`${runPrefix}-updated-sku`);
  });

  it("retains a variant referenced by inventory history during update", async () => {
    const input = await createInput();
    const created = await createProduct(input);
    createdProductIds.push(created.id);
    const color = created.colors[0];
    const variant = color?.variants[0];
    if (!color || !variant) throw new Error("Create fixture did not return color and variant.");

    await prisma.inventoryMovement.create({
      data: {
        variantId: variant.id,
        type: InventoryMovementType.INITIAL,
        delta: variant.stock,
        reason: "Admin product integration fixture.",
      },
    });

    const updated = await updateProduct(created.id, {
      ...input,
      id: created.id,
      colors: [],
    });
    const retainedVariant = await prisma.productVariant.findUnique({ where: { id: variant.id } });

    expect(updated.colors).toHaveLength(1);
    expect(updated.colors[0]?.variants).toHaveLength(1);
    expect(retainedVariant).toMatchObject({ id: variant.id, productId: created.id });
  });

  it("archives a product without deleting its aggregate children", async () => {
    const input = await createInput();
    const created = await createProduct(input);
    createdProductIds.push(created.id);

    const archived = await archiveProduct(created.id);

    expect(archived.status).toBe(ProductStatus.ARCHIVED);
    expect(archived.featured).toBe(false);
    expect(archived.colors).toHaveLength(1);
    expect(archived.colors[0]?.variants).toHaveLength(1);
  });

  it("maps duplicate SKU to CONFLICT and missing taxonomy to NOT_FOUND", async () => {
    const input = await createInput();
    const created = await createProduct(input);
    createdProductIds.push(created.id);

    const duplicateInput = await createInput({ sku: input.colors[0]?.variants[0]?.sku });
    await expectAppErrorCode(createProduct(duplicateInput), "CONFLICT");

    const missingTaxonomyInput = {
      ...input,
      name: nextName(),
      collectionSlug: `${runPrefix}-missing`,
    };
    await expectAppErrorCode(createProduct(missingTaxonomyInput), "NOT_FOUND");
  });

  it("rejects customer and unauthenticated mutations", async () => {
    const input = await createInput({ status: "DRAFT" });
    authState.currentUser = {
      userId: `${runPrefix}-customer`,
      email: `${runPrefix}-customer@test.local`,
      name: "Admin Test Customer",
      role: Role.CUSTOMER,
    };
    await expectAppErrorCode(createProduct(input), "FORBIDDEN");

    authState.currentUser = null;
    await expectAppErrorCode(createProduct(input), "UNAUTHENTICATED");
  });
});
