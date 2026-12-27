"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { Role } from "@prisma/client";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/server/db/prisma";
import { ID_PHONE_REGEX } from "@/lib/validation";
import { isAppError } from "@/server/lib/errors";
import {
  assertAuthRateLimit,
  recordAuthFailure,
  resetAuthRateLimit,
} from "@/server/lib/rate-limit";
import {
  type AuthPortal,
  getPortalMismatchMessage,
  isPortalAllowedForRole,
  parseAuthPortal,
} from "@/models/domain/authPortalRules";

interface AuthActionResult {
  success: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  user?: {
    id: string;
    email: string;
    name: string;
    role: Role;
  };
}

export async function loginAction(formData: {
  email: string;
  password: string;
  portal?: AuthPortal;
}): Promise<AuthActionResult> {
  const email = formData.email.trim().toLowerCase();
  const password = formData.password;
  const portal = parseAuthPortal(formData.portal) ?? "customer";

  if (!email || !email.includes("@")) {
    return {
      success: false,
      message: "Please enter a valid email address.",
      fieldErrors: { email: "Valid email is required." },
    };
  }

  if (!password) {
    return {
      success: false,
      message: "Password is required.",
      fieldErrors: { password: "Password is required." },
    };
  }

  try {
    await assertAuthRateLimit("login", email);

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, role: true, passwordHash: true },
    });

    if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      await recordAuthFailure("login", email);
      return {
        success: false,
        message: "Invalid email or password.",
      };
    }

    if (!isPortalAllowedForRole(portal, user.role)) {
      return {
        success: false,
        message: getPortalMismatchMessage(portal),
      };
    }

    await signIn("credentials", {
      email,
      password,
      portal,
      redirect: false,
    });
    await resetAuthRateLimit("login", email);

    return {
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name ?? "ZCorté Member",
        role: user.role,
      },
    };
  } catch (error) {
    if (isAppError(error)) {
      return {
        success: false,
        message: error.message,
      };
    }

    if (error instanceof AuthError) {
      return {
        success: false,
        message: "Invalid email or password.",
      };
    }

    return {
      success: false,
      message: "Authentication error occurred.",
    };
  }
}

export async function registerAction(formData: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword?: string;
}): Promise<AuthActionResult> {
  const name = formData.name.trim();
  const email = formData.email.trim().toLowerCase();
  const phone = formData.phone.trim().replace(/[\s-]/g, "");
  const password = formData.password;

  const fieldErrors: Record<string, string> = {};

  if (!name) {
    fieldErrors.name = "Full name is required.";
  }

  if (!email || !email.includes("@")) {
    fieldErrors.email = "Valid email is required.";
  }

  if (!phone) {
    fieldErrors.phone = "Phone number is required.";
  } else if (!ID_PHONE_REGEX.test(phone)) {
    fieldErrors.phone =
      "Enter a valid Indonesian mobile number (e.g. +628123456789 or 08123456789).";
  }

  if (!password || password.length < 10) {
    fieldErrors.password = "Password must be at least 10 characters long.";
  }

  if (formData.confirmPassword !== undefined && password !== formData.confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      success: false,
      message: "Please correct the highlighted form errors.",
      fieldErrors,
    };
  }

  try {
    await assertAuthRateLimit("register", email);

    const existing = await prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      await recordAuthFailure("register", email);
      return {
        success: false,
        message: "An account with this email address already exists.",
        fieldErrors: { email: "Email is already registered." },
      };
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role: Role.CUSTOMER,
      },
    });

    await signIn("credentials", {
      email: newUser.email,
      password,
      redirect: false,
    });

    return {
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name ?? name,
        role: newUser.role,
      },
    };
  } catch (error) {
    if (isAppError(error)) {
      return {
        success: false,
        message: error.message,
      };
    }

    return {
      success: false,
      message: "Registration error occurred.",
    };
  }
}

export async function logoutAction() {
  await signOut({ redirect: false });
}
