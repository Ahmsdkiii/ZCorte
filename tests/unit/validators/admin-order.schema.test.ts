import { OrderStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import {
  adminOrderListInputSchema,
  adminOrderStatusInputSchema,
} from "@/validators/admin-order.schema";

describe("admin order schemas", () => {
  it("applies safe pagination defaults", () => {
    expect(adminOrderListInputSchema.parse({})).toMatchObject({ page: 1, limit: 20 });
  });

  it("rejects an inverted date range", () => {
    const result = adminOrderListInputSchema.safeParse({ from: "2026-12-20", to: "2026-12-19" });
    expect(result.success).toBe(false);
  });

  it("rejects unknown filter fields", () => {
    const result = adminOrderListInputSchema.safeParse({ unexpected: true });
    expect(result.success).toBe(false);
  });

  it("accepts a valid status mutation", () => {
    const result = adminOrderStatusInputSchema.parse({
      orderId: "order-1",
      toStatus: OrderStatus.SHIPPED,
      courier: "JNE",
      trackingNo: "AWB-123",
    });
    expect(result.toStatus).toBe(OrderStatus.SHIPPED);
  });
});
