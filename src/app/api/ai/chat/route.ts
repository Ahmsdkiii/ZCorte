import { NextRequest, NextResponse } from "next/server";

import { auth } from "@/auth";
import { isAppError, toActionResult } from "@/server/lib/errors";
import { assertPublicRateLimit } from "@/server/lib/public-rate-limit";
import { assistantService } from "@/server/services/assistant.service";
import { assistantChatSchema } from "@/validators/assistant.schema";
import { toValidationErrorResult } from "@/validators/product.schema";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim();
    await assertPublicRateLimit("ai-assistant-chat", ip);

    const body: unknown = await request.json().catch(() => null);
    const parsed = assistantChatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        toValidationErrorResult(parsed.error, "Invalid assistant message payload."),
        { status: 400 }
      );
    }

    const session = await auth();
    const userId = typeof session?.user?.id === "string" ? session.user.id : undefined;
    const result = await assistantService.respond(parsed.data.message, userId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(toActionResult(error), {
      status: isAppError(error) ? error.status : 500,
    });
  }
}
