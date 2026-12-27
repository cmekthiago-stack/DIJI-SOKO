import { getPool, withTransaction, AppError } from "shared";

export type ReconciliationStatus =
  | "OPEN"
  | "RESOLVED"
  | "ESCALATED";

export type ReconciliationDecision =
  | "INVESTIGATION_STARTED"
  | "REFUND_REQUESTED"
  | "REFUND_INITIATED"
  | "REFUND_CONFIRMED"
  | "PAYMENT_VERIFIED"
  | "ESCALATED";

export type ReconciliationCase = {
  id: string;
  payment_id: string;
  status: ReconciliationStatus;
  created_at: Date;
  updated_at: Date;
};

export type ReconciliationHistory = {
  id: string;
  case_id: string;
  admin_id: string;
  decision: ReconciliationDecision;
  notes: string;
  created_at: Date;
};

export async function listReconciliationCases(
  status?: ReconciliationStatus
): Promise<ReconciliationCase[]> {
  const result = await getPool().query<ReconciliationCase>(
    `
    SELECT
      id,
      payment_id,
      status,
      created_at,
      updated_at
    FROM payment_reconciliation_cases
    WHERE ($1::text IS NULL OR status = $1)
    ORDER BY created_at ASC
    `,
    [status ?? null]
  );

  return result.rows;
}

export async function findReconciliationCaseById(
  caseId: string
): Promise<{
  id: string;
  payment_id: string;
  case_status: ReconciliationStatus;
  case_created_at: Date;
  case_updated_at: Date;
  order_id: string;
  order_status: string;
  order_amount: string;
  expires_at: Date;
  buyer_id: string;
  product_id: string;
  product_status: string;
  product_title: string;
  payment_status: string;
  provider: string;
  payment_amount: string;
  currency: string;
  provider_reference: string | null;
  checkout_request_id: string | null;
  payment_created_at: Date;
  payment_updated_at: Date;
} | null> {
  const result = await getPool().query(
    `
    SELECT
      c.id,
      c.payment_id,
      c.status AS case_status,
      c.created_at AS case_created_at,
      c.updated_at AS case_updated_at,
      o.id AS order_id,
      o.status AS order_status,
      o.amount AS order_amount,
      o.expires_at,
      o.buyer_id,
      pr.id AS product_id,
      pr.status AS product_status,
      pr.title AS product_title,
      p.status AS payment_status,
      p.provider,
      p.amount AS payment_amount,
      p.currency,
      p.provider_reference,
      p.checkout_request_id,
      p.created_at AS payment_created_at,
      p.updated_at AS payment_updated_at
    FROM payment_reconciliation_cases c
    JOIN payments p ON p.id = c.payment_id
    JOIN orders o ON o.id = p.order_id
    JOIN products pr ON pr.id = o.product_id
    WHERE c.id = $1
    LIMIT 1
    `,
    [caseId]
  );

  return result.rows[0] ?? null;
}

export async function listReconciliationHistory(
  caseId: string
): Promise<ReconciliationHistory[]> {
  const result = await getPool().query<ReconciliationHistory>(
    `
    SELECT
      id,
      case_id,
      admin_id,
      decision,
      notes,
      created_at
    FROM payment_reconciliation_history
    WHERE case_id = $1
    ORDER BY created_at ASC
    `,
    [caseId]
  );

  return result.rows;
}

export async function recordReconciliationDecision(input: {
  caseId: string;
  adminId: string;
  decision: ReconciliationDecision;
  notes: string;
}): Promise<ReconciliationHistory> {
  return withTransaction(async (client) => {
    const caseResult = await client.query<ReconciliationCase>(
      `
      SELECT
        id,
        payment_id,
        status,
        created_at,
        updated_at
      FROM payment_reconciliation_cases
      WHERE id = $1
      FOR UPDATE
      `,
      [input.caseId]
    );

    const reconciliationCase = caseResult.rows[0];

    if (!reconciliationCase) {
      throw new AppError("Reconciliation case not found", 404);
    }

    if (
      reconciliationCase.status === "RESOLVED" &&
      input.decision !== "ESCALATED"
    ) {
      throw new AppError(
        "This reconciliation case is already resolved",
        409
      );
    }

    const historyResult = await client.query<ReconciliationHistory>(
      `
      INSERT INTO payment_reconciliation_history (
        case_id,
        admin_id,
        decision,
        notes
      )
      VALUES ($1, $2, $3, $4)
      RETURNING
        id,
        case_id,
        admin_id,
        decision,
        notes,
        created_at
      `,
      [
        input.caseId,
        input.adminId,
        input.decision,
        input.notes.trim()
      ]
    );

    if (input.decision === "ESCALATED") {
      await client.query(
        `
        UPDATE payment_reconciliation_cases
        SET status = 'ESCALATED',
            updated_at = NOW()
        WHERE id = $1
        `,
        [input.caseId]
      );
    }

    const history = historyResult.rows[0];

    if (!history) {
      throw new AppError(
        "Failed to record reconciliation decision",
        500
      );
    }

    return history;
  });
}
