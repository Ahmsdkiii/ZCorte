import "server-only";

import { AppError } from "@/server/lib/errors";
import { withTransaction } from "@/server/db/transaction";
import { addressRepository } from "@/server/repositories/address.repository";
import type { AddressInput, UpdateAddressInput } from "@/validators/account.schema";

const MAX_ADDRESSES = 5;

function toAddressData(input: AddressInput) {
  return {
    recipientName: input.recipientName,
    phone: input.phone,
    street: input.street,
    apartment: input.apartment || null,
    city: input.city,
    province: input.province,
    postalCode: input.postalCode,
  };
}

export const addressService = {
  async create(userId: string, input: AddressInput) {
    return withTransaction(async (tx) => {
      const count = await addressRepository.countByUserId(userId, tx);
      if (count >= MAX_ADDRESSES) throw new AppError("CONFLICT", "You can save up to 5 addresses.");
      const isDefault = input.isDefault === true || count === 0;
      if (isDefault) await addressRepository.clearDefault(userId, tx);
      return addressRepository.create({ userId, ...toAddressData(input), isDefault }, tx);
    });
  },

  async update(userId: string, input: UpdateAddressInput) {
    return withTransaction(async (tx) => {
      const existing = await addressRepository.findOwned(input.addressId, userId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Address not found.");
      const isDefault = input.isDefault === true || existing.isDefault;
      if (isDefault) await addressRepository.clearDefault(userId, tx);
      const result = await addressRepository.update(
        input.addressId,
        userId,
        { ...toAddressData(input), isDefault },
        tx
      );
      if (result.count === 0) throw new AppError("NOT_FOUND", "Address not found.");
      return addressRepository.findOwned(input.addressId, userId, tx);
    });
  },

  async setDefault(userId: string, addressId: string) {
    return withTransaction(async (tx) => {
      if (!(await addressRepository.findOwned(addressId, userId, tx)))
        throw new AppError("NOT_FOUND", "Address not found.");
      await addressRepository.clearDefault(userId, tx);
      await addressRepository.update(addressId, userId, { isDefault: true }, tx);
    });
  },

  async remove(userId: string, addressId: string) {
    return withTransaction(async (tx) => {
      const existing = await addressRepository.findOwned(addressId, userId, tx);
      if (!existing) throw new AppError("NOT_FOUND", "Address not found.");
      await addressRepository.delete(addressId, userId, tx);
      if (existing.isDefault) {
        const latest = await addressRepository.findLatest(userId, tx);
        if (latest) await addressRepository.update(latest.id, userId, { isDefault: true }, tx);
      }
    });
  },
};
