export interface AssistantProductCardDTO {
  id: string;
  slug: string;
  name: string;
  price: number;
  collectionName: string;
  categoryName: string;
  image: string | null;
  inStock: boolean;
  availableSizes: string[];
}

export type AssistantMessageRole = "user" | "assistant";

export interface AssistantMessageDTO {
  id: string;
  role: AssistantMessageRole;
  content: string;
  products?: AssistantProductCardDTO[];
  suggestions?: string[];
  createdAt: string;
  isError?: boolean;
}

export interface AssistantChatResponseDTO {
  reply: string;
  products: AssistantProductCardDTO[];
  suggestions: string[];
}
