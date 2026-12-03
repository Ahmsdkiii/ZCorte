import { NextRequest, NextResponse } from "next/server";

import { isAppError, toActionResult } from "@/server/lib/errors";
import { assertPublicRateLimit } from "@/server/lib/public-rate-limit";
import { productService } from "@/server/services/product.service";
import { productSearchQuerySchema, toValidationErrorResult } from "@/validators/product.schema";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip")?.trim();
    await assertPublicRateLimit("product-search", ip);

    const parsed = productSearchQuerySchema.safeParse({
      q: request.nextUrl.searchParams.get("q") ?? "",
    });
    if (!parsed.success) {
      return NextResponse.json(toValidationErrorResult(parsed.error, "Invalid search query."), {
        status: 400,
      });
    }

    const results = await productService.searchProducts(parsed.data.q);
    return NextResponse.json(
      { results },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(toActionResult(error), {
      status: isAppError(error) ? error.status : 500,
    });
  }
}
