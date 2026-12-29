export type TelegramNotificationType =
  | "ORDER_PAID"
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "ORDER_CANCELLED_AFTER_PAID"
  | "PAYMENT_NEEDS_ATTENTION"
  | "UNPROCESSED_REMINDER"
  | "SCHEDULED_REPORT";

export type TelegramNotificationStatus = "PENDING" | "SENT" | "FAILED";

export interface TelegramNotificationDTO {
  id: string;
  type: TelegramNotificationType;
  status: TelegramNotificationStatus;
  title: string;
  body: string;
  dedupeKey: string;
  createdAt: string;
  sentAt: string | null;
}

export interface TelegramMessageDTO {
  id: string;
  sender: "owner" | "bot";
  command?: string;
  text: string;
  createdAt: string;
}

export interface TelegramSimulatorInitialDataDTO {
  ownerName: string;
  ownerEmail: string;
  notifications: TelegramNotificationDTO[];
}
