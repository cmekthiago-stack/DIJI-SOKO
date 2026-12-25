import {
  createSellerVerification,
  findVerificationBySellerId,
  findVerificationById,
  findPendingVerifications,
  reviewSellerVerification,
} from "../repositories/seller-verification.repo";

import { AppError } from "shared";

export async function submitSellerVerification(input: {
  sellerId: string;
  verificationReference: string;
  businessName?: string;
  description?: string;
}) {
  const existing = await findVerificationBySellerId(input.sellerId);

  if (existing?.status === "PENDING") {
    throw new AppError(
      "You already have a pending seller verification request",
      409
    );
  }

  return createSellerVerification(input);
}

export async function getSellerVerificationStatus(
  sellerId: string
) {
  const verification = await findVerificationBySellerId(sellerId);

  if (!verification) {
    return {
      status: "NOT_SUBMITTED",
    };
  }

  return verification;
}

export async function getPendingSellerVerifications(
  adminRole: string
) {
  if (adminRole !== "ADMIN") {
    throw new AppError("Admin access required", 403);
  }

  return findPendingVerifications();
}

export async function reviewVerification(input: {
  adminId: string;
  adminRole: string;
  verificationId: string;
  status: "VERIFIED" | "REJECTED";
  reviewNotes?: string;
}) {
  if (input.adminRole !== "ADMIN") {
    throw new AppError("Admin access required", 403);
  }

  const existing = await findVerificationById(
    input.verificationId
  );

  if (!existing) {
    throw new AppError("Verification request not found", 404);
  }

  if (existing.seller_id === input.adminId) {
    throw new AppError(
      "Administrators cannot review their own seller verification",
      403
    );
  }

  const verification = await reviewSellerVerification({
    verificationId: input.verificationId,
    adminId: input.adminId,
    status: input.status,
    reviewNotes: input.reviewNotes,
  });

  if (!verification) {
    throw new AppError(
      "Verification request not found or already reviewed",
      404
    );
  }

  return verification;
}
