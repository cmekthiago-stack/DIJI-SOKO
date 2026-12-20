import { z } from "zod";

export const createOrderSchema = z.object({
  productId: z.string().uuid("A valid product ID is required"),
});

export type createOrderInput = z.infer<typeof createOrderSchema>;

export const initiatePaymentSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .max(20, "Phone number is too long"),
});

export type initiatePaymentInput = z.infer<
  typeof initiatePaymentSchema
>;