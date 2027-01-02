"use server";

import { AuthError } from "next-auth";
import { Role } from "@prisma/client";
import { signIn, signOut } from "@/auth";
import { type AuthPortal, parseAuthPortal } from "@/models/domain/authPortalRules";
import { isAppError } from "@/server/lib/errors";
import { authService } from "@/server/services/auth.service";
import { loginInputSchema, registerInputSchema } from "@/validators/auth.schema";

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

function mapAppFieldErrors(
  fieldErrors?: Record<string, string[]>
): Record<string, string> | undefined {
  if (!fieldErrors) return undefined;
  const flat: Record<string, string> = {};
  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (messages[0]) flat[key] = messages[0];
  }
  return Object.keys(flat).length > 0 ? flat : undefined;
}

export async function loginAction(formData: {
  email: string;
  password: string;
  portal?: AuthPortal;
}): Promise<AuthActionResult> {
  const parsed = loginInputSchema.safeParse(formData);
  if (!parsed.success) {
    const fieldErrors = mapAppFieldErrors(parsed.error.flatten().fieldErrors);
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Please check your login credentials.",
      fieldErrors,
    };
  }

  const { email, password } = parsed.data;
  const portal = parseAuthPortal(parsed.data.portal) ?? "customer";

  try {
    const user = await authService.verifyCredentialsForPortal(email, password, portal);
    await signIn("credentials", { email, password, portal, redirect: false });
    await authService.onLoginSucceeded(user, portal);
    return { success: true, user };
  } catch (error) {
    if (isAppError(error)) {
      return {
        success: false,
        message: error.message,
        fieldErrors: mapAppFieldErrors(error.fieldErrors),
      };
    }
    if (error instanceof AuthError) {
      return { success: false, message: "Invalid email or password." };
    }
    return { success: false, message: "Authentication error occurred." };
  }
}

export async function registerAction(formData: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword?: string;
}): Promise<AuthActionResult> {
  const parsed = registerInputSchema.safeParse(formData);
  if (!parsed.success) {
    const fieldErrors = mapAppFieldErrors(parsed.error.flatten().fieldErrors);
    return {
      success: false,
      message: "Please correct the highlighted form errors.",
      fieldErrors,
    };
  }

  const { name, email, phone, password } = parsed.data;

  try {
    const user = await authService.registerCustomer({ name, email, phone, password });
    await signIn("credentials", {
      email: user.email,
      password,
      portal: "customer",
      redirect: false,
    });
    return { success: true, user };
  } catch (error) {
    if (isAppError(error)) {
      return {
        success: false,
        message: error.message,
        fieldErrors: mapAppFieldErrors(error.fieldErrors),
      };
    }
    return { success: false, message: "Registration error occurred." };
  }
}

export async function logoutAction() {
  await signOut({ redirect: false });
}
