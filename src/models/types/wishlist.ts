import type { Product } from "./product";

export interface WishlistItemDTO {
  id: string;
  productId: string;
  createdAt: string;
  isAvailable: boolean;
  product: Product;
}

export interface WishlistToggleResult {
  wishlisted: boolean;
  productId: string;
}
