import type { Request, Response, NextFunction } from "express";
import { AppError, successResponse } from "shared";
import * as paymentService from "../services/payment.service";

function requireIdentity(req: Request) {
  const userId = req.header("x-user-id");

  if (!userId) {
    throw new AppError("Missing user identity", 401);
  }

  return userId;
}

export async function initiateOrderPayment(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const buyerId = requireIdentity(req);
    const orderId = String(req.params.id);

    const result = await paymentService.initiateOrderPayment({
      orderId,
      buyerId,
      phoneNumber: req.body.phoneNumber,
    });

    successResponse(res, result, 202);
  } catch (error) {
    next(error);
  }
}
export async function checkOrderPaymentStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const buyerId = requireIdentity(req);
    const orderId = String(req.params.id);

    const result = await paymentService.checkOrderPaymentStatus({
      orderId,
      buyerId,
    });

    successResponse(res, result);
  } catch (error) {
    next(error);
  }
}