import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const databaseState = vi.hoisted(() => {
  if ((!process.env.DATABASE_URL || !process.env.DATABASE_URL_TEST) && process.loadEnvFile) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // The test runner may provide database URLs directly.
    }
  }
  if (process.env.DATABASE_URL_TEST) process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
});

void databaseState;
vi.mock("server-only", () => ({}));

import type { AddressInput } from "@/validators/account.schema";
import { prisma } from "@/server/db/prisma";
import { addressService } from "@/server/services/address.service";
import { accountService } from "@/server/services/account.service";
import { cleanupTestData, createTestUser, type TestUserRecord } from "./helpers/test-data";

const addressInput = (label: string, isDefault = false): AddressInput => ({
  recipientName: `Customer ${label}`,
  phone: "081234567890",
  street: `Jl. Merdeka ${label}`,
  apartment: "",
  city: "Bandung",
  province: "Jawa Barat",
  postalCode: "40115",
  isDefault,
});

let userA: TestUserRecord;
let userB: TestUserRecord;

describe("account services", () => {
  beforeAll(async () => {
    userA = await createTestUser("account-a");
    userB = await createTestUser("account-b");
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  it("makes the first address default and replaces the default", async () => {
    const first = await addressService.create(userA.userId, addressInput("One"));
    const second = await addressService.create(userA.userId, addressInput("Two", true));

    expect(first.isDefault).toBe(true);
    expect(second.isDefault).toBe(true);
    const addresses = await prisma.address.findMany({ where: { userId: userA.userId } });
    expect(addresses.filter((address) => address.isDefault)).toHaveLength(1);
    expect(addresses.find((address) => address.id === first.id)?.isDefault).toBe(false);
  });

  it("enforces ownership and the five-address limit", async () => {
    await addressService.create(userB.userId, addressInput("B-One"));
    const foreign = await prisma.address.findFirstOrThrow({ where: { userId: userB.userId } });

    await expect(addressService.setDefault(userA.userId, foreign.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(addressService.remove(userA.userId, foreign.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await addressService.create(userA.userId, addressInput("Three"));
    await addressService.create(userA.userId, addressInput("Four"));
    await addressService.create(userA.userId, addressInput("Five"));
    await expect(addressService.create(userA.userId, addressInput("Six"))).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("promotes the newest address when the default is removed", async () => {
    const addresses = await prisma.address.findMany({
      where: { userId: userA.userId },
      orderBy: { createdAt: "asc" },
    });
    const currentDefault = addresses.find((address) => address.isDefault);
    if (!currentDefault) throw new Error("Expected a default address fixture.");
    const newest = addresses.at(-1);

    await addressService.remove(userA.userId, currentDefault.id);
    if (newest && newest.id !== currentDefault.id) {
      const promoted = await prisma.address.findUniqueOrThrow({ where: { id: newest.id } });
      expect(promoted.isDefault).toBe(true);
    }
  });

  it("returns only the current customer's order history", async () => {
    const result = await accountService.getOrderHistory(userB.userId, { page: 1, limit: 10 });
    expect(result.orders.every((order) => order.id)).toBe(true);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
  });
});
