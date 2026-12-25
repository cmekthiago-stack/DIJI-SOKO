
import { Task } from "../utils/types";
import { patchTaskInput, createTaskInput } from "../schemas/task.schemas";
import { getPool, withTransaction, TOPICS } from "shared";
import { createOutboxEvent } from "./outbox.repository";

export async function isSellerVerified(
  sellerId: string
): Promise<boolean> {
  const result = await getPool().query(
    `
    SELECT status
    FROM seller_verifications
    WHERE seller_id = $1
    ORDER BY submitted_at DESC
    LIMIT 1
    `,
    [sellerId]
  );

  return result.rows[0]?.status === "VERIFIED";
}

export async function createTask(input: {
  product: createTaskInput;
  sellerId: string;
}): Promise<Task> {
  return withTransaction(async (client) => {
    const result = await client.query<Task>(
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

    const newlyCreatedTask = result.rows[0];

    await createOutboxEvent(client, {
      topic: TOPICS.TASK_EVENTS,
      messageKey: newlyCreatedTask.id,
      payload: {
        eventType: "product.created",
        productId: newlyCreatedTask.id,
        userId: input.sellerId,
        message: "Product created successfully",
        timestamp: new Date().toISOString()
      }
    });

    return newlyCreatedTask;
  });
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
    WHERE status = 'AVAILABLE'
    ORDER BY created_at DESC
    `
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
  id: string,
  userId: string
): Promise<boolean> {
  return withTransaction(async (client) => {
    const result = await client.query(
      `
      UPDATE products
      SET status = 'REMOVED',
          updated_at = NOW()
      WHERE id = $1
        AND status <> 'REMOVED'
      RETURNING id
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return false;
    }

    await createOutboxEvent(client, {
      topic: TOPICS.TASK_EVENTS,
      messageKey: id,
      payload: {
        eventType: "product.removed",
        productId: id,
        userId,
        message: "Product removed successfully",
        timestamp: new Date().toISOString()
      }
    });

    return true;
  });
}

export async function patchSingleTaskById(
  id: string,
  input: patchTaskInput,
  userId: string
): Promise<Task | null> {
  return withTransaction(async (client) => {
    const result = await client.query<Task>(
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

    const updatedTask = result.rows[0];

    if (!updatedTask) {
      return null;
    }

    await createOutboxEvent(client, {
      topic: TOPICS.TASK_EVENTS,
      messageKey: updatedTask.id,
      payload: {
        eventType: "product.updated",
        productId: updatedTask.id,
        userId,
        message: "Product updated successfully",
        timestamp: new Date().toISOString()
      }
    });

    return updatedTask;
  });
}