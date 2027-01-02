import { OrderStatus, ProductStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { AuthContext } from "@/server/auth/guards";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/lib/errors";
import { addressService } from "@/server/services/address.service";
import { orderLifecycleService } from "@/server/services/order-lifecycle.service";
import { reportService } from "@/server/services/report.service";
import { telegramSimulatorService } from "@/server/services/telegram-simulator.service";
import {
  cleanupTestData,
  createTestUser,
  createTestVariant,
  TEST_RUN_PREFIX,
  type TestUserRecord,
} from "./helpers/test-data";

const authState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // Environment may be supplied directly by the runner.
    }
  }
  if (!process.env.DATABASE_URL_TEST) {
    throw new Error("DATABASE_URL_TEST must be configured for authorization IDOR tests.");
  }
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
  return { user: null as AuthContext | null };
});

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guards", () => ({
  requireUser: vi.fn(async () => {
    if (!authState.user) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    return authState.user;
  }),
  requireRole: vi.fn(async (role: Role) => {
    if (!authState.user) throw new AppError("UNAUTHENTICATED", "Authentication required.");
    if (authState.user.role !== role) {
      throw new AppError("FORBIDDEN", "Owner role required.");
    }
    return authState.user;
  }),
}));

let customerA: TestUserRecord;
let customerB: TestUserRecord;
let orderNumberA = "";
let addressIdA = "";

describe.skipIf(process.env.NODE_ENV === "production")(
  "authorization and anti-IDOR integration",
  () => {
    beforeAll(async () => {
      customerA = await createTestUser("idor_a");
      customerB = await createTestUser("idor_b");
      const variant = await createTestVariant({ stock: 3, status: ProductStatus.ACTIVE });

      const address = await addressService.create(customerA.userId, {
        recipientName: "Customer A",
        phone: "081234567890",
        street: "Jl. Braga No. 10",
        city: "Bandung",
        province: "West Java",
        postalCode: "40111",
        isDefault: true,
      });
      addressIdA = address.id;

      const order = await prisma.order.create({
        data: {
          orderNumber: `${TEST_RUN_PREFIX}_IDOR_01`,
          userId: customerA.userId,
          status: OrderStatus.PENDING_PAYMENT,
          subtotal: variant.price,
          shippingCost: 15_000,
          total: variant.price + 15_000,
          shippingMethod: "standard",
          shippingAddress: {},
          idempotencyKey: `${TEST_RUN_PREFIX}_idor_order`,
          expiresAt: new Date(Date.now() + 86_400_000),
        },
        select: { orderNumber: true },
      });
      orderNumberA = order.orderNumber;
    });

    afterAll(async () => {
      await prisma.order.deleteMany({
        where: { userId: { in: [customerA.userId, customerB.userId] } },
      });
      await prisma.address.deleteMany({
        where: { userId: { in: [customerA.userId, customerB.userId] } },
      });
      await cleanupTestData();
      await prisma.$disconnect();
    });

    it("blocks Customer B from mutating Customer A addresses and orders", async () => {
      authState.user = {
        userId: customerB.userId,
        email: customerB.email,
        name: customerB.name,
        role: Role.CUSTOMER,
      };

      await expect(addressService.setDefault(customerB.userId, addressIdA)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(addressService.remove(customerB.userId, addressIdA)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(
        orderLifecycleService.cancelMyOrder({ orderNumber: orderNumberA })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("blocks Customer role from Owner report and Telegram services", async () => {
      authState.user = {
        userId: customerA.userId,
        email: customerA.email,
        name: customerA.name,
        role: Role.CUSTOMER,
      };

      await expect(reportService.getSalesSummary("today")).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(
        telegramSimulatorService.runCommand("/sales_today", customerA.userId)
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });
  }
);
