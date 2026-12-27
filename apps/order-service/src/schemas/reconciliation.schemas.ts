import { z } from "zod";

export const reconciliationDecisionSchema = z.object({
  decision: z.enum([
    "INVESTIGATION_STARTED",
    "REFUND_REQUESTED",
    "REFUND_INITIATED",
    "REFUND_CONFIRMED",
    "PAYMENT_VERIFIED",
    "ESCALATED",
  ]),
  notes: z
    .string()
    .trim()
    .min(1, "Reconciliation notes are required")
    .max(2000, "Notes cannot exceed 2000 characters"),
});

export type ReconciliationDecisionInput = z.infer<
  typeof reconciliationDecisionSchema
>;