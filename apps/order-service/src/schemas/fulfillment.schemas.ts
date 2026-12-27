
import { z } from "zod";

export const updateFulfillmentSchema = z.object({
  status: z.enum([
    "PROCESSING",
    "READY_FOR_HANDOVER",
  ]),

  fulfillmentMethod: z.enum([
    "SELLER_PICKUP",
    "AGREED_MEETING",
    "SELLER_DELIVERY",
  ]),

  notes: z
    .string()
    .trim()
    .max(500, "Notes cannot exceed 500 characters")
    .optional(),
});

export type UpdateFulfillmentInput = z.infer<
  typeof updateFulfillmentSchema
>;
