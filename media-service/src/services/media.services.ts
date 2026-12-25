
import { AppError } from "shared";
import * as mediaRepo from "../repositories/media.repositories";
import { uploadBuffer } from "../utils/storage";
import { publishProductImageEvent } from "../kafka";
import { convertToPublicProductImage } from "../utils/media.utils";

export async function assertProductAccess(
  productId: string,
  userId: string,
  role: string
) {
  const product = await mediaRepo.findProductAccess(productId);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  if (role !== "ADMIN" && product.seller_id !== userId) {
    throw new AppError("Forbidden", 403);
  }
}

export async function uploadProductImage(input: {
  productId: string;
  userId: string;
  role: string;
  file?: Express.Multer.File;
}) {
  if (!input.file) {
    throw new AppError("Image file is needed", 400);
  }

  await assertProductAccess(
    input.productId,
    input.userId,
    input.role
  );

  const uploaded = await uploadBuffer(
    input.file.buffer,
    input.file.mimetype
  );

  const image = await mediaRepo.createProductImage({
    productId: input.productId,
    imageUrl: uploaded.imageUrl,
    publicId: uploaded.publicId,
    uploadedBy: input.userId,
  });

  await publishProductImageEvent(input.productId, input.userId);

  return convertToPublicProductImage(image);
}

export async function listProductImages(input: {
  productId: string;
  userId: string;
  role: string;
}) {
  const product = await mediaRepo.findProductAccess(input.productId);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const rows = await mediaRepo.listByProductId(input.productId);

  return rows.map(convertToPublicProductImage);
}
