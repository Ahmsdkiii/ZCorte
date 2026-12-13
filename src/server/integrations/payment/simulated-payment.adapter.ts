import { randomUUID } from "node:crypto";

import type { SimulatedPaymentGateway } from "@/server/integrations/payment/payment-gateway";

export const simulatedPaymentGateway: SimulatedPaymentGateway = {
  provider: "simulated",

  async createPayment(input) {
    return { providerRef: `sim_${input.orderNumber}_${randomUUID()}` };
  },

  async simulatePayment(input) {
    return {
      status: input.outcome === "success" ? "PAID" : "FAILED",
      amount: input.amount,
    };
  },
};
