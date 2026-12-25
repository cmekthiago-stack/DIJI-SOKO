import { Request, Response, NextFunction } from "express";
import * as sellerVerificationService from "../services/seller-verification.service";
import { AppError, successResponse } from "shared";

export async function submitVerification(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const sellerId = req.headers["x-user-id"];

    if (!sellerId) {
      throw new AppError("Missing x-user-id header", 401);
    }

    const verification = await sellerVerificationService.submitSellerVerification({
      sellerId: sellerId as string,
      verificationReference: req.body.verificationReference,
      businessName: req.body.businessName,
      description: req.body.description,
    });

    successResponse(res, { verification }, 201);
  } catch (error) {
    next(error);
  }
}

export async function getMyVerificationStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const sellerId = req.headers["x-user-id"];

    if (!sellerId) {
      throw new AppError("Missing x-user-id header", 401);
    }

    const verification =
      await sellerVerificationService.getSellerVerificationStatus(
        sellerId as string
      );

    successResponse(res, { verification });
  } catch (error) {
    next(error);
  }
}