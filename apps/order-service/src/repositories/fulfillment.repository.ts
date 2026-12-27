
import { getPool, withTransaction, AppError } from "shared";

import type {
  FulfillmentStatus,
  FulfillmentMethod,
  OrderFulfillment,
} from "../utils/types";

export type FulfillmentDetails = OrderFulfillment & {
  buyer_id: string;
  seller_id: string;
  product_id: string;
  product_title: string;
  product_status: string;
};

export type FulfillmentHistory = {
  id: string;
  fulfillment_id: string;
  previous_status: FulfillmentStatus | null;
  new_status: FulfillmentStatus;
  actor_type: "USER" | "SYSTEM";
  changed_by: string | null;
  notes: string | null;
  created_at: Date;
};

// Retrieve fulfillment details for an order.
export async function findFulfillmentByOrderId(
  orderId: string
): Promise<FulfillmentDetails | null> {
  const result = await getPool().query<FulfillmentDetails>(
    `
    SELECT
      f.id,
      f.order_id,
      f.status,
      f.fulfillment_method,
      f.buyer_confirmed_at,
      f.seller_confirmed_at,
      f.created_at,
      f.updated_at,
      o.buyer_id,
      o.product_id,
      pr.seller_id,
      pr.title AS product_title,
      pr.status AS product_status
    FROM order_fulfillment f
    JOIN orders o ON o.id = f.order_id
    JOIN products pr ON pr.id = o.product_id
    WHERE f.order_id = $1
    LIMIT 1
    `,
    [orderId]
  );

  return result.rows[0] ?? null;
}

// Retrieve the history of fulfillment status changes.
export async function listFulfillmentHistory(
  fulfillmentId: string
): Promise<FulfillmentHistory[]> {
  const result = await getPool().query<FulfillmentHistory>(
    `
    SELECT
      id,
      fulfillment_id,
      previous_status,
      new_status,
      actor_type,
      changed_by,
      notes,
      created_at
    FROM order_fulfillment_history
    WHERE fulfillment_id = $1
    ORDER BY created_at ASC
    `,
    [fulfillmentId]
  );

  return result.rows;
}

// Seller updates the fulfillment method and progresses its status.
export async function updateSellerFulfillment(input: {
  orderId: string;
  sellerId: string;
  status: "PROCESSING" | "READY_FOR_HANDOVER";
  fulfillmentMethod: FulfillmentMethod;
  notes?: string;
}): Promise<OrderFulfillment> {
  return withTransaction(async (client) => {
    // Lock the product first, following the order service lock convention.
    const productResult = await client.query<{
      id: string;
      seller_id: string;
    }>(
      `
      SELECT
        pr.id,
        pr.seller_id
      FROM products pr
      JOIN orders o ON o.product_id = pr.id
      WHERE o.id = $1
      FOR UPDATE OF pr
      `,
      [input.orderId]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new AppError("Order or product not found", 404);
    }

    if (product.seller_id !== input.sellerId) {
      throw new AppError(
        "You are not authorized to manage this fulfillment",
        403
      );
    }

    // Only the seller's latest verification record determines eligibility.
    const verificationResult = await client.query<{
      status: string;
    }>(
      `
      SELECT status
      FROM seller_verifications
      WHERE seller_id = $1
      ORDER BY submitted_at DESC, id DESC
      LIMIT 1
      FOR UPDATE
      `,
      [input.sellerId]
    );

    if (verificationResult.rows[0]?.status !== "VERIFIED") {
      throw new AppError(
        "Seller verification is required to manage fulfillment",
        403
      );
    }

    const orderResult = await client.query<{
      id: string;
      status: string;
    }>(
      `
      SELECT id, status
      FROM orders
      WHERE id = $1
      FOR UPDATE
      `,
      [input.orderId]
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.status !== "CONFIRMED") {
      throw new AppError(
        "Only confirmed orders can be fulfilled",
        409
      );
    }

    const fulfillmentResult = await client.query<OrderFulfillment>(
      `
      SELECT *
      FROM order_fulfillment
      WHERE order_id = $1
      FOR UPDATE
      `,
      [input.orderId]
    );

    const fulfillment = fulfillmentResult.rows[0];

    if (!fulfillment) {
      throw new AppError("Fulfillment record not found", 404);
    }

    if (fulfillment.status === "COMPLETED") {
      throw new AppError(
        "Fulfillment is already completed",
        409
      );
    }

    const allowedNextStatus: Record<
      "PROCESSING" | "READY_FOR_HANDOVER",
      FulfillmentStatus[]
    > = {
      PROCESSING: ["AWAITING_SELLER"],
      READY_FOR_HANDOVER: ["PROCESSING"],
    };

    if (
      !allowedNextStatus[input.status].includes(fulfillment.status)
    ) {
      throw new AppError(
        `Cannot move fulfillment from ${fulfillment.status} to ${input.status}`,
        409
      );
    }

    const updateResult = await client.query<OrderFulfillment>(
      `
      UPDATE order_fulfillment
        SET
          status = $1,
          fulfillment_method = $2,
          seller_confirmed_at = CASE
            WHEN $1 = 'READY_FOR_HANDOVER' THEN NOW()
            ELSE seller_confirmed_at
          END,
          updated_at = NOW()
        WHERE id = $3
        RETURNING *
      `,
      [
        input.status,
        input.fulfillmentMethod,
        fulfillment.id,
      ]
    );

    const updatedFulfillment = updateResult.rows[0];

    if (!updatedFulfillment) {
      throw new AppError("Failed to update fulfillment", 500);
    }

    await client.query(
      `
      INSERT INTO order_fulfillment_history (
        fulfillment_id,
        previous_status,
        new_status,
        actor_type,
        changed_by,
        notes
      )
      VALUES ($1, $2, $3, 'USER', $4, $5)
      `,
      [
        fulfillment.id,
        fulfillment.status,
        input.status,
        input.sellerId,
        input.notes?.trim() || null,
      ]
    );

    return updatedFulfillment;
  });
}


// Buyer confirms receipt and completes fulfillment.
export async function confirmBuyerReceipt(input: {
  orderId: string;
  buyerId: string;
}): Promise<OrderFulfillment> {
  return withTransaction(async (client) => {
    // Find and lock the product first to preserve lock ordering.
    const productResult = await client.query<{
      id: string;
      status: string;
    }>(
      `
      SELECT
        pr.id,
        pr.status
      FROM products pr
      JOIN orders o ON o.product_id = pr.id
      WHERE o.id = $1
      FOR UPDATE OF pr
      `,
      [input.orderId]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new AppError("Order or product not found", 404);
    }
    // Lock and verify the order belongs to this buyer.
    const orderResult = await client.query<{
      id: string;
      buyer_id: string;
      status: string;
    }>(
      `
      SELECT id, buyer_id, status
      FROM orders
      WHERE id = $1
      FOR UPDATE
      `,
      [input.orderId]
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.buyer_id !== input.buyerId) {
      throw new AppError(
        "You are not authorized to confirm this order",
        403
      );
    }
    if (product.status !== "RESERVED") {
      throw new AppError(
        "Product is not reserved for this order",
        409
      );
    }

    if (order.status !== "CONFIRMED") {
      throw new AppError(
        "Only confirmed orders can be completed",
        409
      );
    }

    const fulfillmentResult = await client.query<OrderFulfillment>(
      `
      SELECT *
      FROM order_fulfillment
      WHERE order_id = $1
      FOR UPDATE
      `,
      [input.orderId]
    );

    const fulfillment = fulfillmentResult.rows[0];

    if (!fulfillment) {
      throw new AppError("Fulfillment record not found", 404);
    }

    if (fulfillment.status !== "READY_FOR_HANDOVER") {
      throw new AppError(
        "Fulfillment must be ready for handover before receipt can be confirmed",
        409
      );
    }

    const updateResult = await client.query<OrderFulfillment>(
      `
      UPDATE order_fulfillment
      SET
        status = 'COMPLETED',
        buyer_confirmed_at = NOW(),
        updated_at = NOW()
      WHERE id = $1
        AND status = 'READY_FOR_HANDOVER'
      RETURNING *
      `,
      [fulfillment.id]
    );

    const updatedFulfillment = updateResult.rows[0];

    if (!updatedFulfillment) {
      throw new AppError("Failed to complete fulfillment", 409);
    }

   // Mark the order as completed after buyer confirmation.
   
    const completedOrder = await client.query(
      `
      UPDATE orders
      SET
        status = 'COMPLETED',
        updated_at = NOW()
      WHERE id = $1
        AND status = 'CONFIRMED'
      RETURNING id
      `,
      [input.orderId]
    );

    if (!completedOrder.rows[0]) {
      throw new AppError("Order could not be marked as completed", 409);
    }
    const productUpdate = await client.query(
      `
      UPDATE products
      SET
        status = 'SOLD',
        updated_at = NOW()
      WHERE id = $1
        AND status = 'RESERVED'
      RETURNING id
      `,
      [product.id]
    );

    if (!productUpdate.rows[0]) {
      throw new AppError(
        "Product could not be marked as sold",
        409
      );
    }

    await client.query(
      `
      INSERT INTO order_fulfillment_history (
        fulfillment_id,
        previous_status,
        new_status,
        actor_type,
        changed_by,
        notes
      )
      VALUES ($1, $2, 'COMPLETED', 'USER', $3, $4)
      `,
      [
        fulfillment.id,
        fulfillment.status,
        input.buyerId,
        "Buyer confirmed receipt of the product.",
      ]
    );

    return updatedFulfillment;
  });
}

