
import { ProductImage } from "./types";

export function convertToPublicProductImage(image: ProductImage) {
  return {
    id: image.id,
    productId: image.product_id,
    imageUrl: image.image_url,
    publicId: image.public_id,
    uploadedBy: image.uploaded_by,
    createdAt: image.created_at,
  };
}