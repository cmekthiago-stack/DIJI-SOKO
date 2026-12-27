import type { Request, Response, NextFunction } from "express";
import { AppError, successResponse } from "shared";

import * as reconciliationService from "../services/reconciliation.service";

import type {
  ReconciliationStatus,
  ReconciliationDecision,
} from "../repositories/reconciliation.repository";

function requireIdentity(req: Request): string {
  const adminId = req.header("x-user-id");

  if (!adminId) {
    throw new AppError("Missing user identity", 401);
  }

  return adminId;
}

// GET: List reconciliation cases.
export async function getReconciliationCases(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const adminId = requireIdentity(req);

    const status = req.query.status
      ? String(req.query.status) as ReconciliationStatus
      : undefined;

    const result =
      await reconciliationService.getReconciliationCases({
        adminId,
        status,
      });

    successResponse(res, result);
  } catch (error) {
    next(error);
  }
}

// GET: View one reconciliation case and its history.
export async function getReconciliationCase(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const adminId = requireIdentity(req);
    const caseId = String(req.params.id);

    const result =
      await reconciliationService.getReconciliationCase({
        adminId,
        caseId,
      });

    successResponse(res, result);
  } catch (error) {
    next(error);
  }
}

// POST: Record an administrator's decision.
export async function submitReconciliationDecision(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const adminId = requireIdentity(req);
    const caseId = String(req.params.id);

    const result =
      await reconciliationService.submitReconciliationDecision({
        adminId,
        caseId,
        decision: req.body.decision as ReconciliationDecision,
        notes: req.body.notes,
      });

    successResponse(res, result, 201);
  } catch (error) {
    next(error);
  }
}