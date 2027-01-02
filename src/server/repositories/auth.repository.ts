import "server-only";

import { Role } from "@prisma/client";
import { prisma } from "@/server/db/prisma";

export const authRepository = {
  findUserForLoginByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });
  },

  existsByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
  },

  createCustomerUser(input: { name: string; email: string; phone: string; passwordHash: string }) {
    return prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: input.passwordHash,
        role: Role.CUSTOMER,
      },
      select: { id: true, email: true, name: true, role: true },
    });
  },
};
