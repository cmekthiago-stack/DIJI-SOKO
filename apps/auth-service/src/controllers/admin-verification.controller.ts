import { Request, Response, NextFunction } from "express";
import * as sellerVerificationService from "../services/seller-verification.service";
import { AppError, successResponse } from "shared";

export async function getPendingVerifications(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const adminId = req.headers["x-user-id"];
    const adminRole = req.headers["x-user-role"];

    if (!adminId || !adminRole) {
      throw new AppError("Missing authenticated user information", 401);
    }

    const verifications =
      await sellerVerificationService.getPendingSellerVerifications(
        adminRole as string
      );

    successResponse(res, { verifications });
  } catch (error) {
    next(error);
  }
}

export async function reviewVerification(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const adminId = req.headers["x-user-id"];
    const adminRole = req.headers["x-user-role"];

    if (!adminId || !adminRole) {
      throw new AppError("Missing authenticated user information", 401);
    }

    const verification =
      await sellerVerificationService.reviewVerification({
        adminId: adminId as string,
        adminRole: adminRole as string,
        verificationId: String(req.params.id),
        status: req.body.status,
        reviewNotes: req.body.reviewNotes,
      });

    successResponse(res, { verification });
  } catch (error) {
    next(error);
  }
}