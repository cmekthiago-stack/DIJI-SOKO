
import { Workflow } from "../utils/types";
import { getPool } from "shared";

export async function createWorkflow(input: {
  eventId: string;
  productId: string;
  eventType: string;
  message: string;
  createdBy: string;
}): Promise<Workflow | null> {
  const result = await getPool().query<Workflow>(
    `
    INSERT INTO product_workflows
      (event_id, product_id, event_type, message, created_by)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (event_id) DO NOTHING
    RETURNING
      id,
      event_id,
      product_id,
      event_type,
      message,
      created_by,
      created_at
    `,
    [
      input.eventId,
      input.productId,
      input.eventType,
      input.message,
      input.createdBy,
    ]
  );

  return result.rows[0] ?? null;
}

export async function listWorkflowsByProductId(
  productId: string
): Promise<Workflow[]> {
  const result = await getPool().query<Workflow>(
    `
    SELECT
      id,
      event_id,
      product_id,
      event_type,
      message,
      created_by,
      created_at
    FROM product_workflows
    WHERE product_id = $1
    ORDER BY created_at DESC
    `,
    [productId]
  );

  return result.rows;
}

export async function findProductOwner(
  productId: string
): Promise<{ seller_id: string } | null> {
  const result = await getPool().query<{ seller_id: string }>(
    `
    SELECT seller_id
    FROM products
    WHERE id = $1
    `,
    [productId]
  );

  return result.rows[0] ?? null;
}