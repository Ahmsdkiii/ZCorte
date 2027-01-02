import { describe, expect, it } from "vitest";

import {
  addressInputSchema,
  orderHistoryQuerySchema,
  profileInputSchema,
} from "@/validators/account.schema";

const validAddress = {
  recipientName: "Test Customer",
  phone: "081234567890",
  street: "Jl. Merdeka No. 10",
  apartment: "",
  city: "Bandung",
  province: "Jawa Barat",
  postalCode: "40115",
  isDefault: false,
};

describe("account validators", () => {
  it("accepts a valid saved address", () => {
    expect(addressInputSchema.safeParse(validAddress).success).toBe(true);
  });

  it("rejects invalid phone, postal code, and unknown fields", () => {
    expect(
      addressInputSchema.safeParse({
        ...validAddress,
        phone: "not-a-phone",
        postalCode: "1234",
        unknown: "blocked",
      }).success
    ).toBe(false);
  });

  it("rejects a profile name shorter than two characters", () => {
    expect(profileInputSchema.safeParse({ name: "A", phone: "" }).success).toBe(false);
  });

  it("applies safe defaults and rejects invalid order history pagination", () => {
    expect(orderHistoryQuerySchema.parse({})).toEqual({ page: 1, limit: 10 });
    expect(orderHistoryQuerySchema.safeParse({ page: 0, limit: 100 }).success).toBe(false);
  });
});
