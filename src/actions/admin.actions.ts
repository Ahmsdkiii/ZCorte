"use server";

import { revalidatePath } from "next/cache";
import { Role, ProductStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireRole } from "@/server/auth/guards";
import type { ActionResult } from "@/lib/action-result";
import type { ReportSalesSummaryDTO } from "@/models/types/report";
import { toActionResult } from "@/server/lib/errors";
import { reportService } from "@/server/services/report.service";
import type {
  AdminDashboardDataDTO,
  AdminOrderStatus,
  AdminProductStatus,
} from "@/models/types/admin";

export interface AdminActionResult<T = void> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

async function requireOwner() {
  return requireRole(Role.OWNER);
}

export async function getAdminDashboardDataAction(): Promise<
  AdminActionResult<AdminDashboardDataDTO>
> {
  try {
    const session = await requireOwner();

    const [report, orders, products] = await Promise.all([
      reportService.getDashboard("today", 30),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          user: { select: { name: true, email: true } },
          items: true,
        },
      }),
      prisma.product.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          collection: { select: { name: true } },
          category: { select: { name: true } },
          colors: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
            },
          },
          variants: { select: { stock: true } },
        },
      }),
    ]);

    const data: AdminDashboardDataDTO = {
      owner: {
        name: session.name || "ZCorté Owner",
        email: session.email,
      },
      report,
      products: products.map((p) => {
        const totalStock = p.variants.reduce(
          (acc: number, v: { stock: number }) => acc + v.stock,
          0
        );
        const primaryImage = p.colors[0]?.images[0]?.url || "/images/apex/campaign-main-0.jpeg";

        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          price: p.price,
          status: p.status as AdminProductStatus,
          collectionName: p.collection.name,
          categoryName: p.category.name,
          totalStock,
          image: primaryImage,
          createdAt: p.createdAt.toISOString(),
        };
      }),
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.user.name || "Customer",
        customerEmail: o.user.email,
        status: o.status as AdminOrderStatus,
        total: o.total,
        shippingCourier: o.shippingCourier,
        trackingNumber: o.trackingNumber,
        itemCount: o.items.reduce((acc, item) => acc + item.quantity, 0),
        createdAt: o.createdAt.toISOString(),
      })),
    };

    return { success: true, data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load admin data";
    return { success: false, error: msg };
  }
}

const reportPeriodSchema = z.enum(["today", "7d", "30d"]);

export async function getAdminReportAction(
  input: unknown
): Promise<ActionResult<ReportSalesSummaryDTO>> {
  const parsed = reportPeriodSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Invalid report period." };
  }

  try {
    return { ok: true, data: await reportService.getSalesSummary(parsed.data) };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function adminUpdateProductStatusAction(params: {
  productId: string;
  status: AdminProductStatus;
}): Promise<AdminActionResult> {
  try {
    await requireOwner();

    await prisma.product.update({
      where: { id: params.productId },
      data: { status: params.status as ProductStatus },
    });

    revalidatePath("/admin");
    revalidatePath("/shop");
    return { success: true, message: "Product status updated." };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update product";
    return { success: false, error: msg };
  }
}
