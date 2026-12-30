import { z } from "zod";

export const sizeRecommendationInputSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  colorName: z.string().trim().min(1).max(120),
  heightCm: z.number().finite().min(130).max(220),
  weightKg: z.number().finite().min(30).max(200),
  fitPreference: z.enum(["slim", "regular", "relaxed"]),
});

export type SizeRecommendationInput = z.infer<typeof sizeRecommendationInputSchema>;
