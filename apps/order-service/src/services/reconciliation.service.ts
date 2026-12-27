import { AppError, getPool } from "shared";

import * as reconciliationRepository from "../repositories/reconciliation.repository";

import type {
  ReconciliationStatus,
  ReconciliationDecision,
} from "../repositories/reconciliation.repository";

// Confirm that the requesting user is an administrator.
async function requireAdmin(adminId: string): Promise<void> {
  if (!adminId || !adminId.trim()) {
    throw new AppError("Administrator identity is required", 401);
  }

  const result = await getPool().query(
    `
    SELECT id
    FROM users
    WHERE id = $1
      AND role = 'ADMIN'
    LIMIT 1
    `,
    [adminId]
  );

  if (result.rows.length === 0) {
    throw new AppError(
      "Administrator access is required",
      403
    );
  }
}

// Validate reconciliation case status.
function validateStatus(
  status?: ReconciliationStatus
): void {
  if (
    status &&
    !["OPEN", "RESOLVED", "ESCALATED"].includes(status)
  ) {
    throw new AppError(
      "Invalid reconciliation case status",
      400
    );
  }
}

// List reconciliation cases.
export async function getReconciliationCases(input: {
  adminId: string;
  status?: ReconciliationStatus;
}) {
  await requireAdmin(input.adminId);

  validateStatus(input.status);

  return reconciliationRepository.listReconciliationCases(
    input.status
  );
}

// Retrieve one case and its history.
export async function getReconciliationCase(input: {
  adminId: string;
  caseId: string;
}) {
  await requireAdmin(input.adminId);

  if (!input.caseId || !input.caseId.trim()) {
    throw new AppError(
      "Reconciliation case ID is required",
      400
    );
  }

  const reconciliationCase =
    await reconciliationRepository.findReconciliationCaseById(
      input.caseId
    );

  if (!reconciliationCase) {
    throw new AppError(
      "Reconciliation case not found",
      404
    );
  }

  const history =
    await reconciliationRepository.listReconciliationHistory(
      input.caseId
    );

  return {
    reconciliationCase,
    history,
  };
}

// Record an administrator's reconciliation decision.
export async function submitReconciliationDecision(input: {
  adminId: string;
  caseId: string;
  decision: ReconciliationDecision;
  notes: string;
}) {
  await requireAdmin(input.adminId);

  if (!input.caseId || !input.caseId.trim()) {
    throw new AppError(
      "Reconciliation case ID is required",
      400
    );
  }

  const allowedDecisions: ReconciliationDecision[] = [
    "INVESTIGATION_STARTED",
    "REFUND_REQUESTED",
    "REFUND_INITIATED",
    "REFUND_CONFIRMED",
    "PAYMENT_VERIFIED",
    "ESCALATED",
  ];

  if (!allowedDecisions.includes(input.decision)) {
    throw new AppError(
      "Invalid reconciliation decision",
      400
    );
  }

  if (
    typeof input.notes !== "string" ||
    input.notes.trim().length === 0
  ) {
    throw new AppError(
      "Reconciliation notes are required",
      400
    );
  }

  if (input.notes.trim().length > 2000) {
    throw new AppError(
      "Reconciliation notes cannot exceed 2000 characters",
      400
    );
  }

  return reconciliationRepository.recordReconciliationDecision({
    caseId: input.caseId,
    adminId: input.adminId,
    decision: input.decision,
    notes: input.notes.trim(),
  });
}