import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findLatestOrderByUserId: vi.fn(),
  queryCatalogProducts: vi.fn(),
  getFeaturedProducts: vi.fn(),
  getShippingSettings: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/repositories/assistant.repository", () => ({
  assistantRepository: { findLatestOrderByUserId: mocks.findLatestOrderByUserId },
}));
vi.mock("@/server/services/product.service", () => ({
  productService: {
    queryCatalogProducts: mocks.queryCatalogProducts,
    getFeaturedProducts: mocks.getFeaturedProducts,
  },
}));
vi.mock("@/server/services/store-settings.service", () => ({
  storeSettingsService: { getShippingSettings: mocks.getShippingSettings },
}));

import { assistantService } from "@/server/services/assistant.service";

const product = {
  id: "product-1",
  slug: "field-shell",
  name: "Field Shell",
  collection: "tactix" as const,
  category: "outerwear" as const,
  price: 650_000,
  featured: true,
  description: "A technical shell.",
  colors: [
    {
      id: "black",
      name: "Black",
      swatch: "#000000",
      images: { front: "/field-shell.jpg", back: "/field-shell-back.jpg" },
      stockBySize: { M: 2, L: 0 },
    },
  ],
  sizes: ["M", "L"] as const,
  isConcept: false,
  specifications: { concept: "", materials: "Nylon", fit: "Regular fit", care: "Wash cold" },
  relatedProductSlugs: [],
};

describe("assistantService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getFeaturedProducts.mockResolvedValue([]);
  });

  it("returns live catalog price and availability", async () => {
    mocks.queryCatalogProducts.mockResolvedValue({ items: [product], totalCount: 1 });

    const response = await assistantService.respond("Show TACTIX gear under Rp750k");

    expect(response.products[0]).toMatchObject({
      id: "product-1",
      price: 650_000,
      inStock: true,
      availableSizes: ["M"],
    });
    expect(response.reply).toContain("live catalog");
  });

  it("reads shipping FAQ rates from store settings", async () => {
    mocks.getShippingSettings.mockResolvedValue({
      standard: 17_500,
      standardEta: "4–6 business days",
      express: 49_000,
      expressEta: "1–3 business days",
    });

    const response = await assistantService.respond("How much is shipping?");

    expect(response.reply).toContain("Rp17.500");
    expect(response.reply).toContain("Rp49.000");
    expect(response.reply).toContain("4–6 business days");
    expect(response.reply).not.toContain("Rp45.000");
  });

  it("reads only the signed-in user's latest order", async () => {
    mocks.findLatestOrderByUserId.mockResolvedValue({
      orderNumber: "ZCT-0001",
      status: "SHIPPED",
      shippingCourier: "JNE",
      trackingNumber: "AWB-1",
    });

    const response = await assistantService.respond("Check my order status", "customer-1");

    expect(mocks.findLatestOrderByUserId).toHaveBeenCalledWith("customer-1");
    expect(response.reply).toContain("ZCT-0001");
    expect(response.reply).toContain("SHIPPED");
    expect(response.reply).toContain("AWB-1");
  });

  it("does not expose order data to visitors", async () => {
    const response = await assistantService.respond("Show my order tracking");

    expect(mocks.findLatestOrderByUserId).not.toHaveBeenCalled();
    expect(response.reply).toContain("please sign in");
  });
});
