import type { Request, Response, NextFunction } from "express";
import * as orderService from "../services/order.service";
import { AppError, successResponse } from "shared";

function requireIdentity(req: Request) {
  const userId = req.header("x-user-id");
  const role = req.header("x-user-role");

  if (!userId || !role) {
    throw new AppError("Missing user identity", 401);
  }

  return { userId, role };
}

export async function createOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);

    const order = await orderService.createOrder(
      req.body.productId,
      userId
    );

    successResponse(res, { order }, 201);
  } catch (error) {
    next(error);
  }
}

export async function listMyOrders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);

    const orders = await orderService.listMyOrders(userId);

    successResponse(res, { orders });
  } catch (error) {
    next(error);
  }
}

export async function getMyOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);
    const orderId = String(req.params.id);

    const order = await orderService.getMyOrder(orderId, userId);

    successResponse(res, { order });
  } catch (error) {
    next(error);
  }
}

export async function cancelMyOrder(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId } = requireIdentity(req);
    const orderId = String(req.params.id);

    const order = await orderService.cancelMyOrder(
      orderId,
      userId
    );

    successResponse(res, { order });
  } catch (error) {
    next(error);
  }
}
