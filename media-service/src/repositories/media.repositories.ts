
import { ProductImage } from "../utils/types";
import { getPool } from "shared";

export async function findProductAccess(productId: string): Promise<{
  id: string;
  seller_id: string;
} | null> {
  const result = await getPool().query<{
    id: string;
    seller_id: string;
  }>(
    `SELECT id, seller_id FROM products WHERE id = $1`,
    [productId]
  );

  return result.rows[0] ?? null;
}

export async function createProductImage(input: {
  productId: string;
  imageUrl: string;
  publicId: string;
  uploadedBy: string;
}): Promise<ProductImage> {
  const result = await getPool().query<ProductImage>(
    `
    INSERT INTO product_images (
      product_id,
      image_url,
      public_id,
      uploaded_by
    )
    VALUES ($1, $2, $3, $4)
    RETURNING
      id,
      product_id,
      image_url,
      public_id,
      uploaded_by,
      created_at
    `,
    [
      input.productId,
      input.imageUrl,
      input.publicId,
      input.uploadedBy
    ]
  );

  return result.rows[0];
}

export async function listByProductId(
  productId: string
): Promise<ProductImage[]> {
  const result = await getPool().query<ProductImage>(
    `
    SELECT
      id,
      product_id,
      image_url,
      public_id,
      uploaded_by,
      created_at
    FROM product_images
    WHERE product_id = $1
    ORDER BY created_at DESC
    `,
    [productId]
  );

  return result.rows;
}
