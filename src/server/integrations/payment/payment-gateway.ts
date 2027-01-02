import type { PaymentMethod } from "@prisma/client";

export type SimulatedPaymentOutcome = "success" | "failure";

export interface CreatePaymentInput {
  orderNumber: string;
  method: PaymentMethod;
  amount: number;
}

export interface PaymentGatewayReference {
  providerRef: string;
}

export interface SimulateGatewayPaymentInput extends PaymentGatewayReference {
  amount: number;
  outcome: SimulatedPaymentOutcome;
}

export interface SimulatedGatewayPaymentResult {
  status: "PAID" | "FAILED";
  amount: number;
}

export interface PaymentGateway {
  readonly provider: string;
  createPayment(input: CreatePaymentInput): Promise<PaymentGatewayReference>;
}

export interface SimulatedPaymentGateway extends PaymentGateway {
  simulatePayment(input: SimulateGatewayPaymentInput): Promise<SimulatedGatewayPaymentResult>;
}
