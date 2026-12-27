
import type { Request, Response, NextFunction } from "express";
import * as fulfillmentService from "../services/fulfillment.service";
import { AppError, successResponse } from "shared";

function requireIdentity(req: Request) {
  const userId = req.header("x-user-id");
  const role = req.header("x-user-role");

  if (!userId || !role) {
    throw new AppError("Missing user identity", 401);
  }

  return { userId, role };
}

// Buyer or seller retrieves fulfillment details and history.
export async function getMyFulfillment(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);
    const orderId = String(req.params.id);

    const result = await fulfillmentService.getMyFulfillment(
      orderId,
      userId
    );

    successResponse(res, result);
  } catch (error) {
    next(error);
  }
}

// Seller updates fulfillment progress.
export async function updateMyFulfillment(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);
    const orderId = String(req.params.id);

    const fulfillment =
      await fulfillmentService.updateMyFulfillment({
        orderId,
        sellerId: userId,
        status: req.body.status,
        fulfillmentMethod: req.body.fulfillmentMethod,
        notes: req.body.notes,
      });

    successResponse(res, { fulfillment });
  } catch (error) {
    next(error);
  }
}

// Buyer confirms receipt.
export async function confirmMyReceipt(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);
    const orderId = String(req.params.id);

    const fulfillment =
      await fulfillmentService.confirmMyReceipt(
        orderId,
        userId
      );

    successResponse(res, { fulfillment });
  } catch (error) {
    next(error);
  }
}