import type { BrandStoryContentDTO } from "./brand-story";
import type { StoryStepAdminDTO, StoryStepScope } from "./story";

export interface InventoryVariantDTO {
  id: string;
  sku: string;
  productName: string;
  productSlug: string;
  colorName: string;
  size: string | null;
  stock: number;
  lowStockThreshold: number;
}

export interface InventoryLowStockDTO extends InventoryVariantDTO {
  categoryName: string;
}

export interface InventoryMovementDTO {
  id: string;
  sku: string;
  productName: string;
  type: "INITIAL" | "RESERVE" | "RELEASE" | "ADJUSTMENT";
  delta: number;
  reason: string;
  actorName: string;
  createdAt: string;
}

export interface AdminInventoryDataDTO {
  variants: InventoryVariantDTO[];
  lowStockVariants: InventoryVariantDTO[];
  movements: InventoryMovementDTO[];
}

export interface OperationalSettingsDTO {
  standardRate: number;
  standardEta: string;
  expressRate: number;
  expressEta: string;
  defaultLowStockThreshold: number;
}

export type BrandStorySettingsFormDTO = BrandStoryContentDTO;

export interface AdminSettingsDataDTO {
  operational: OperationalSettingsDTO;
  brandStory: BrandStorySettingsFormDTO;
  storySteps: Record<StoryStepScope, StoryStepAdminDTO[]>;
}

export type AuditChannelValue = "WEB" | "SIMULATOR" | "TELEGRAM";
export type AuditChannelFilter = "ALL" | AuditChannelValue;

export interface AuditLogEntryDTO {
  id: string;
  actorName: string;
  actorEmail: string;
  channel: AuditChannelValue;
  action: string;
  entity: string;
  metadataPreview: string;
  createdAt: string;
}
