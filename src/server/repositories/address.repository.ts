import "server-only";

import { Prisma, type PrismaClient } from "@prisma/client";
import type { TransactionClient } from "@/server/db/transaction";

type AddressDbClient = PrismaClient | TransactionClient;
type AddressData = Prisma.AddressUncheckedCreateInput;
type AddressUpdateData = Prisma.AddressUpdateManyMutationInput;

export const addressRepository = {
  countByUserId(userId: string, db: AddressDbClient) {
    return db.address.count({ where: { userId } });
  },

  findOwned(addressId: string, userId: string, db: AddressDbClient) {
    return db.address.findFirst({ where: { id: addressId, userId } });
  },

  clearDefault(userId: string, db: AddressDbClient) {
    return db.address.updateMany({ where: { userId }, data: { isDefault: false } });
  },

  create(data: AddressData, db: AddressDbClient) {
    return db.address.create({ data });
  },

  update(addressId: string, userId: string, data: AddressUpdateData, db: AddressDbClient) {
    return db.address.updateMany({ where: { id: addressId, userId }, data });
  },

  delete(addressId: string, userId: string, db: AddressDbClient) {
    return db.address.deleteMany({ where: { id: addressId, userId } });
  },

  findLatest(userId: string, db: AddressDbClient) {
    return db.address.findFirst({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  },
};
