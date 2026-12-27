import { Router } from "express";
import { validateBody } from "shared";

import * as reconciliationController from "../controllers/reconciliation.controller";
import { reconciliationDecisionSchema } from "../schemas/reconciliation.schemas";

const router = Router();

// List reconciliation cases.
router.get(
  "/",
  reconciliationController.getReconciliationCases
);

// View one reconciliation case and its history.
router.get(
  "/:id",
  reconciliationController.getReconciliationCase
);

// Record an administrator's decision.
router.post(
  "/:id/decisions",
  validateBody(reconciliationDecisionSchema),
  reconciliationController.submitReconciliationDecision
);

export default router;