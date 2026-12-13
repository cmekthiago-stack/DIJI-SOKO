
import { z } from "zod";

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Product title is required"),
  description: z.string().trim().min(1, "Product description is required"),
  price: z.number().positive("Price must be greater than zero"),
  condition: z.enum(["NEW", "USED"]),
  category_id: z.string().uuid("A valid category ID is required"),
});

export const patchTaskSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1).optional(),
  price: z.number().positive().optional(),
  condition: z.enum(["NEW", "USED"]).optional(),
  category_id: z.string().uuid().optional(),
  status: z.enum(["AVAILABLE", "RESERVED", "SOLD", "REMOVED"]).optional(),
}).refine(
  (input) => Object.keys(input).length > 0,
  { message: "At least one field must be provided" }
);

export type createTaskInput = z.infer<typeof createTaskSchema>;
export type patchTaskInput = z.infer<typeof patchTaskSchema>;
