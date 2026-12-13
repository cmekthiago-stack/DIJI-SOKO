
import { Task } from "./types";

export function convertToPublicTask(product: Task) {
  return {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    condition: product.condition,
    categoryId: product.category_id,
    sellerId: product.seller_id,
    status: product.status,
    createdAt: product.created_at,
    updatedAt: product.updated_at,
  };
}