import "server-only";

import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import {
  type AuthPortal,
  getPortalMismatchMessage,
  isPortalAllowedForRole,
} from "@/models/domain/authPortalRules";
import { AppError } from "@/server/lib/errors";
import {
  assertAuthRateLimit,
  recordAuthFailure,
  resetAuthRateLimit,
} from "@/server/lib/rate-limit";
import { auditRepository } from "@/server/repositories/audit.repository";
import { authRepository } from "@/server/repositories/auth.repository";

export interface AuthenticatedUserDTO {
  id: string;
  email: string;
  name: string;
  role: Role;
}

function isUniqueEmailViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export const authService = {
  async verifyCredentialsForPortal(
    email: string,
    password: string,
    portal: AuthPortal
  ): Promise<AuthenticatedUserDTO> {
    await assertAuthRateLimit("login", email);

    const user = await authRepository.findUserForLoginByEmail(email);

    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      await recordAuthFailure("login", email);
      throw new AppError("UNAUTHENTICATED", "Invalid email or password.");
    }

    if (!isPortalAllowedForRole(portal, user.role)) {
      throw new AppError("FORBIDDEN", getPortalMismatchMessage(portal));
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name ?? "ZCorté Member",
      role: user.role,
    };
  },

  async onLoginSucceeded(user: AuthenticatedUserDTO, portal: AuthPortal): Promise<void> {
    await resetAuthRateLimit("login", user.email);
    if (user.role === Role.OWNER) {
      try {
        await auditRepository.createWebLog({
          actorUserId: user.id,
          action: "OWNER_LOGIN",
          entity: `User:${user.id}`,
          metadata: { portal },
        });
      } catch {
        // Audit write failure must not block an already verified owner sign-in.
      }
    }
  },

  async registerCustomer(input: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<AuthenticatedUserDTO> {
    await assertAuthRateLimit("register", input.email);

    const existing = await authRepository.existsByEmail(input.email);
    if (existing) {
      await recordAuthFailure("register", input.email);
      throw new AppError("CONFLICT", "An account with this email address already exists.", {
        fieldErrors: { email: ["Email is already registered."] },
      });
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const created = await authRepository.createCustomerUser({
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
      });

      return {
        id: created.id,
        email: created.email,
        name: created.name ?? input.name,
        role: created.role,
      };
    } catch (error) {
      if (isUniqueEmailViolation(error)) {
        await recordAuthFailure("register", input.email);
        throw new AppError("CONFLICT", "An account with this email address already exists.", {
          fieldErrors: { email: ["Email is already registered."] },
        });
      }
      throw error;
    }
  },
};
