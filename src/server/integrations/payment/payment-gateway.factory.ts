import { env } from "@/config/env";
import { AppError } from "@/server/lib/errors";
import { simulatedPaymentGateway } from "@/server/integrations/payment/simulated-payment.adapter";
import type {
  PaymentGateway,
  SimulatedPaymentGateway,
} from "@/server/integrations/payment/payment-gateway";

export function getPaymentGateway(): PaymentGateway {
  if (env.PAYMENT_MODE === "simulated") return simulatedPaymentGateway;
  throw new AppError("PROVIDER_UNAVAILABLE", "The configured payment gateway is unavailable.");
}

export function getSimulatedPaymentGateway(): SimulatedPaymentGateway {
  if (env.PAYMENT_MODE !== "simulated") {
    throw new AppError("FORBIDDEN", "Payment simulation is not enabled.");
  }
  return simulatedPaymentGateway;
}
