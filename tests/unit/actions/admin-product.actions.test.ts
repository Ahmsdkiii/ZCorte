import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppError } from "@/server/lib/errors";
import type { AdminProductInput } from "@/validators/admin-product.schema";

const serviceMocks = vi.hoisted(() => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  archiveProduct: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/services/admin-product.service", () => serviceMocks);

import {
  adminArchiveProductAction,
  adminCreateProductAction,
  adminUpdateProductAction,
} from "@/actions/admin-product.actions";

const validInput: AdminProductInput = {
  name: "Movement Tee",
  price: 450000,
  description: "A lightweight everyday tee.",
  collectionSlug: "tactix",
  categorySlug: "tops",
  material: "Organic cotton",
  fit: "REGULAR",
  styleTags: ["everyday"],
  specifications: { care: "Machine wash cold" },
  status: "ACTIVE",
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
          altText: "Movement Tee in olive",
          sortOrder: 0,
        },
      ],
      variants: [
        {
          size: "M",
          sku: "MOVEMENT-OLIVE-M",
          stock: 10,
          lowStockThreshold: 5,
        },
      ],
    },
  ],
};

const savedProduct = {
  id: "product-1",
  slug: "movement-tee",
  name: "Movement Tee",
  status: "ACTIVE",
};

describe("admin product actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid create input before calling the service", async () => {
    const result = await adminCreateProductAction({ ...validInput, price: 0 });

    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(serviceMocks.createProduct).not.toHaveBeenCalled();
  });

  it("creates a valid product and returns a safe DTO", async () => {
    serviceMocks.createProduct.mockResolvedValue(savedProduct);

    const result = await adminCreateProductAction(validInput);

    expect(result).toEqual({ ok: true, data: savedProduct });
    expect(serviceMocks.createProduct).toHaveBeenCalledWith(validInput);
  });

  it("requires an id for update", async () => {
    const result = await adminUpdateProductAction(validInput);

    expect(result).toMatchObject({ ok: false, code: "VALIDATION_ERROR" });
    expect(serviceMocks.updateProduct).not.toHaveBeenCalled();
  });

  it("maps service conflicts to ActionResult", async () => {
    serviceMocks.createProduct.mockRejectedValue(
      new AppError("CONFLICT", "Product slug or SKU is already in use.")
    );

    const result = await adminCreateProductAction(validInput);

    expect(result).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: "Product slug or SKU is already in use.",
    });
  });

  it("archives a product after validating its id", async () => {
    serviceMocks.archiveProduct.mockResolvedValue({ ...savedProduct, status: "ARCHIVED" });

    const result = await adminArchiveProductAction({ id: "product-1" });

    expect(result).toEqual({
      ok: true,
      data: { ...savedProduct, status: "ARCHIVED" },
    });
    expect(serviceMocks.archiveProduct).toHaveBeenCalledWith("product-1");
  });
});
