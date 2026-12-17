
import { Request, Response, NextFunction } from "express";
import { Router } from "express";
import * as mediaController from "../controllers/media.controllers";
import { uploadImage } from "../middleware/upload.middleware";
import { AppError } from "shared";

const router = Router();

function handleUpload(
  req: Request,
  res: Response,
  next: NextFunction
) {
  uploadImage(req, res, (err: unknown) => {
    if (!err) {
      return next();
    }

    if (err instanceof AppError) {
      return next(err);
    }

    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "LIMIT_FILE_SIZE"
    ) {
      return next(
        new AppError("Image must be 10MB or smaller", 400)
      );
    }

    return next(new AppError("Invalid image upload", 400));
  });
}

router.post(
  "/products/:productId/images",
  handleUpload,
  mediaController.uploadProductImage
);

router.get(
  "/products/:productId/images",
  mediaController.listProductImages
);

export default router;
