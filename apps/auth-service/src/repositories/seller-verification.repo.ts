
import { getPool } from "shared";

export async function createSellerVerification(input: {
  sellerId: string;
  verificationReference: string;
  businessName?: string;
  description?: string;
}) {
  const result = await getPool().query(
    `
    INSERT INTO seller_verifications (
      seller_id,
      verification_reference,
      business_name,
      description
    )
    VALUES ($1, $2, $3, $4)
    RETURNING *
    `,
    [
      input.sellerId,
      input.verificationReference,
      input.businessName ?? null,
      input.description ?? null,
    ]
  );

  return result.rows[0];
}

export async function findVerificationBySellerId(
  sellerId: string
) {
  const result = await getPool().query(
    `
    SELECT *
    FROM seller_verifications
    WHERE seller_id = $1
    ORDER BY submitted_at DESC
    LIMIT 1
    `,
    [sellerId]
  );

  return result.rows[0] ?? null;
}

export async function findVerificationById(
  verificationId: string
) {
  const result = await getPool().query(
    `
    SELECT *
    FROM seller_verifications
    WHERE id = $1
    `,
    [verificationId]
  );

  return result.rows[0] ?? null;
}

export async function findPendingVerifications() {
  const result = await getPool().query(
    `
    SELECT *
    FROM seller_verifications
    WHERE status = 'PENDING'
    ORDER BY submitted_at ASC
    `
  );

  return result.rows;
}

export async function reviewSellerVerification(input: {
  verificationId: string;
  adminId: string;
  status: "VERIFIED" | "REJECTED";
  reviewNotes?: string;
}) {
  const result = await getPool().query(
    `
    UPDATE seller_verifications
    SET
      status = $1,
      reviewed_by = $2,
      review_notes = $3,
      reviewed_at = NOW(),
      updated_at = NOW()
    WHERE id = $4
      AND status = 'PENDING'
    RETURNING *
    `,
    [
      input.status,
      input.adminId,
      input.reviewNotes ?? null,
      input.verificationId,
    ]
  );

  return result.rows[0] ?? null;
}