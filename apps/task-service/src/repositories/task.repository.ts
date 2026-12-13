
import { Task } from "../utils/types";
import { patchTaskInput, createTaskInput } from "../schemas/task.schemas";
import { getPool } from "shared";

export async function createTask(input: {
  product: createTaskInput;
  sellerId: string;
}): Promise<Task> {
  const result = await getPool().query<Task>(
    `
    INSERT INTO products (
      title,
      description,
      price,
      condition,
      category_id,
      seller_id
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING
      id,
      title,
      description,
      price,
      condition,
      category_id,
      seller_id,
      status,
      created_at,
      updated_at
    `,
    [
      input.product.title,
      input.product.description,
      input.product.price,
      input.product.condition,
      input.product.category_id,
      input.sellerId
    ]
  );

  return result.rows[0];
}

export async function listTasks(input: {
  userId: string;
  role: string;
}): Promise<Task[]> {
  if (input.role === "ADMIN") {
    const result = await getPool().query<Task>(
      `
      SELECT
        id,
        title,
        description,
        price,
        condition,
        category_id,
        seller_id,
        status,
        created_at,
        updated_at
      FROM products
      ORDER BY created_at DESC
      `
    );

    return result.rows;
  }

  const result = await getPool().query<Task>(
    `
    SELECT
      id,
      title,
      description,
      price,
      condition,
      category_id,
      seller_id,
      status,
      created_at,
      updated_at
    FROM products
    WHERE seller_id = $1
    ORDER BY created_at DESC
    `,
    [input.userId]
  );

  return result.rows;
}

export async function findSingleTaskById(
  id: string
): Promise<Task | null> {
  const result = await getPool().query<Task>(
    `
    SELECT
      id,
      title,
      description,
      price,
      condition,
      category_id,
      seller_id,
      status,
      created_at,
      updated_at
    FROM products
    WHERE id = $1
    `,
    [id]
  );

  return result.rows[0] ?? null;
}

export async function deleteSingleTaskById(
  id: string
): Promise<boolean> {
  const result = await getPool().query(
    `
    UPDATE products
    SET status = 'REMOVED',
        updated_at = NOW()
    WHERE id = $1
      AND status <> 'REMOVED'
    `,
    [id]
  );

  return (result.rowCount ?? 0) > 0;
}

export async function patchSingleTaskById(
  id: string,
  input: patchTaskInput
): Promise<Task | null> {
  const result = await getPool().query<Task>(
    `
    UPDATE products
    SET
      title = COALESCE($2, title),
      description = COALESCE($3, description),
      price = COALESCE($4, price),
      condition = COALESCE($5, condition),
      category_id = COALESCE($6, category_id),
      status = COALESCE($7, status),
      updated_at = NOW()
    WHERE id = $1
    RETURNING
      id,
      title,
      description,
      price,
      condition,
      category_id,
      seller_id,
      status,
      created_at,
      updated_at
    `,
    [
      id,
      input.title ?? null,
      input.description ?? null,
      input.price ?? null,
      input.condition ?? null,
      input.category_id ?? null,
      input.status ?? null
    ]
  );

  return result.rows[0] ?? null;
}