import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(1, "name is required"),
  email: z.string().email("Valid email is needed"),
  password: z.string().min(6, "Password required must be of at least 6 characters long")
});

export const loginSchema = z.object({
  email: z.string().email("Valid email is needed"),
  password: z.string().min(6, "Password must be at least 6 characters long")
});

export const sellerVerificationSchema = z.object({
  verificationReference: z.string().trim().min(1, "Verification reference is required"),
  businessName: z.string().trim().optional(),
  description: z.string().trim().optional(),
});

export type SellerVerificationInput = z.infer<
  typeof sellerVerificationSchema
>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const sellerVerificationReviewSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  reviewNotes: z.string().trim().max(1000).optional(),
});

export type SellerVerificationReviewInput = z.infer<
  typeof sellerVerificationReviewSchema
>;