import "server-only";

import { ProductStatus, Role } from "@prisma/client";
import type {
  AdminDashboardDataDTO,
  AdminOrderStatus,
  AdminProductStatus,
} from "@/models/types/admin";
import { requireRole } from "@/server/auth/guards";
import { adminDashboardRepository } from "@/server/repositories/admin-dashboard.repository";
import { reportService } from "@/server/services/report.service";

export const adminDashboardService = {
  async getDashboardData(): Promise<AdminDashboardDataDTO> {
    const session = await requireRole(Role.OWNER);

    const [report, orders, products] = await Promise.all([
      reportService.getDashboard("today", 30),
      adminDashboardRepository.findRecentOrders(50),
      adminDashboardRepository.findAllProducts(),
    ]);

    return {
      owner: {
        name: session.name || "ZCorté Owner",
        email: session.email,
      },
      report,
      products: products.map((p) => {
        const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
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
  },

  async updateProductStatus(productId: string, status: AdminProductStatus): Promise<void> {
    await requireRole(Role.OWNER);
    await adminDashboardRepository.updateProductStatus(productId, status as ProductStatus);
  },
};
