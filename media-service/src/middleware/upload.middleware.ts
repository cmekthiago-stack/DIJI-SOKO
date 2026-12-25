
import multer from "multer";
import { Request, Response, NextFunction } from "express";
import { AppError } from "shared";
import { fromBuffer } from "file-type";

const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback
  ) => {
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new AppError("Only JPEG, PNG, WebP and GIF images are allowed!", 400)
      );
    }

    cb(null, true);
  },
}).single("image");

export async function validateImageContent(
  req: Request,
  _res: Response,
  next: NextFunction
  ) {
  try {
    if (!req.file) {
      return next();
    }
    const detectedType = await fromBuffer(req.file.buffer);
    if (!detectedType || !allowedTypes.includes(detectedType.mime)) {
      return next(
        new AppError("Invalid image content. Upload a genuine image file.", 400)
      );
    }

    req.file.mimetype = detectedType.mime;

    next();
  } catch (error) {
    next(error);
  }
}
