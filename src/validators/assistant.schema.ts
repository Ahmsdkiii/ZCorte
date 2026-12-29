import { z } from "zod";

const assistantHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(500),
});

export const assistantChatSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Please enter a message.")
    .max(500, "Message must be 500 characters or fewer."),
  history: z.array(assistantHistoryItemSchema).max(10).optional().default([]),
});

export type AssistantChatInput = z.infer<typeof assistantChatSchema>;
