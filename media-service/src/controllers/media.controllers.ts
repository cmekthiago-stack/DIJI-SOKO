
import type { Request, Response, NextFunction } from "express";
import { AppError, successResponse } from "shared";
import * as mediaService from "../services/media.services";

function requireIdentity(req: Request) {
  const userId = req.header("x-user-id");
  const role = req.header("x-user-role");

  if (!userId || !role) {
    throw new AppError("Missing user identity", 401);
  }

  return { userId, role };
}

export async function uploadProductImage(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId, role } = requireIdentity(req);
    const productId = String(req.params.productId);

    const image = await mediaService.uploadProductImage({
      productId,
      userId,
      role,
      file: req.file,
    });

    successResponse(res, { image }, 201);
  } catch (error) {
    next(error);
  }
}

export async function listProductImages(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { userId, role } = requireIdentity(req);
    const productId = String(req.params.productId);

    const images = await mediaService.listProductImages({
      productId,
      userId,
      role,
    });

    successResponse(res, { images });
  } catch (error) {
    next(error);
  }
}