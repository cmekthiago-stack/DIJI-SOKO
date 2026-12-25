
import { getPool, withTransaction, AppError } from "shared";
import { Order } from "../utils/types";

export async function createOrder(input: {
  buyerId: string;
  productId: string;
}): Promise<Order> {
  return withTransaction(async (client) => {
    // Lock the product row while we check and reserve it.
    const productResult = await client.query<{
      id: string;
      seller_id: string;
      price: string;
      status: string;
    }>(
      `
      SELECT
        id,
        seller_id,
        price,
        status
      FROM products
      WHERE id = $1
      FOR UPDATE
      `,
      [input.productId]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    if (product.seller_id === input.buyerId) {
      throw new AppError("You cannot order your own product", 409);
    }

    if (product.status !== "AVAILABLE") {
      throw new AppError("Product is not available", 409);
    }

    // Create the order using the actual product price.
    const orderResult = await client.query<Order>(
      `
      INSERT INTO orders (
        buyer_id,
        product_id,
        amount
      )
      VALUES ($1, $2, $3)
      RETURNING
        id,
        buyer_id,
        product_id,
        amount,
        status,
        expires_at,
        created_at,
        updated_at
      `,
      [
        input.buyerId,
        product.id,
        product.price
      ]
    );

    // Reserve the product for this order.
    await client.query(
      `
      UPDATE products
      SET status = 'RESERVED',
          updated_at = NOW()
      WHERE id = $1
      `,
      [product.id]
    );

    return orderResult.rows[0];
  });
}

export async function findOrderById(
  orderId: string
): Promise<Order | null> {
  const result = await getPool().query<Order>(
    `
    SELECT
      id,
      buyer_id,
      product_id,
      amount,
      status,
      expires_at,
      created_at,
      updated_at
    FROM orders
    WHERE id = $1
    `,
    [orderId]
  );

  return result.rows[0] ?? null;
}

export async function listOrdersByBuyer(
  buyerId: string
): Promise<Order[]> {
  const result = await getPool().query<Order>(
    `
    SELECT
      id,
      buyer_id,
      product_id,
      amount,
      status,
      expires_at,
      created_at,
      updated_at
    FROM orders
    WHERE buyer_id = $1
    ORDER BY created_at DESC
    `,
    [buyerId]
  );

  return result.rows;
}

export async function cancelOrder(
  orderId: string,
  buyerId: string
): Promise<Order> {
  return withTransaction(async (client) => {
    // First find the order to identify its product.
    const initialOrder = await client.query<{
      id: string;
      product_id: string;
      buyer_id: string;
      status: string;
    }>(
      `
      SELECT id, product_id, buyer_id, status
      FROM orders
      WHERE id = $1
      `,
      [orderId]
    );

    const foundOrder = initialOrder.rows[0];

    if (!foundOrder) {
      throw new AppError("Order not found", 404);
    }

    if (foundOrder.buyer_id !== buyerId) {
      throw new AppError("Forbidden", 403);
    }

    // Lock the product first, matching the order-creation lock order.
    const productResult = await client.query<{
      id: string;
      status: string;
    }>(
      `
      SELECT id, status
      FROM products
      WHERE id = $1
      FOR UPDATE
      `,
      [foundOrder.product_id]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // Lock and recheck the order after acquiring the product lock.
    const orderResult = await client.query<Order>(
      `
      SELECT
        id,
        buyer_id,
        product_id,
        amount,
        status,
        expires_at,
        created_at,
        updated_at
      FROM orders
      WHERE id = $1
      FOR UPDATE
      `,
      [orderId]
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (order.buyer_id !== buyerId) {
      throw new AppError("Forbidden", 403);
    }

    if (order.status !== "PENDING") {
      throw new AppError("Only pending orders can be cancelled", 409);
    }

    if (new Date(order.expires_at).getTime() <= Date.now()) {
      throw new AppError("Order has expired", 409);
    }

    if (product.status !== "RESERVED") {
      throw new AppError("Product is not reserved for this order", 409);
    }

    // Cancel the order.
    const cancelledOrder = await client.query<Order>(
      `
      UPDATE orders
      SET status = 'CANCELLED',
          updated_at = NOW()
      WHERE id = $1
      RETURNING
        id,
        buyer_id,
        product_id,
        amount,
        status,
        expires_at,
        created_at,
        updated_at
      `,
      [orderId]
    );

    // Restore product availability.
    await client.query(
      `
      UPDATE products
      SET status = 'AVAILABLE',
          updated_at = NOW()
      WHERE id = $1
      `,
      [order.product_id]
    );

    return cancelledOrder.rows[0];
  });
}

export async function expirePendingOrders(): Promise<number> {
  return withTransaction(async (client) => {
    let expiredCount = 0;

    // 1. Find products with expired pending orders.
    const candidates = await client.query<{
      product_id: string;
    }>(
      `
      SELECT DISTINCT product_id
      FROM orders
      WHERE status = 'PENDING'
        AND expires_at <= NOW()
      ORDER BY product_id
      `
    );

    // 2. Process products in a consistent locking order.
    for (const candidate of candidates.rows) {
      // Lock the product first.
      // Skip products currently being processed elsewhere.
      const productResult = await client.query<{
        id: string;
      }>(
        `
        SELECT id
        FROM products
        WHERE id = $1
        FOR UPDATE SKIP LOCKED
        `,
        [candidate.product_id]
      );

      if (!productResult.rows[0]) {
        continue;
      }

      // 3. Lock expired orders belonging to this product.
      const orderResult = await client.query<{
        id: string;
      }>(
        `
        SELECT id
        FROM orders
        WHERE product_id = $1
          AND status = 'PENDING'
          AND expires_at <= NOW()
        FOR UPDATE SKIP LOCKED
        `,
        [candidate.product_id]
      );

      const orderIds = orderResult.rows.map((order) => order.id);

      if (orderIds.length === 0) {
        continue;
      }

      // 4. Mark expired orders.
      const updateResult = await client.query(
        `
        UPDATE orders
        SET status = 'EXPIRED',
            updated_at = NOW()
        WHERE id = ANY($1::uuid[])
          AND status = 'PENDING'
          AND expires_at <= NOW()
        `,
        [orderIds]
      );

      expiredCount += updateResult.rowCount ?? 0;

      // 5. Release the product only if no active order remains.
      await client.query(
        `
        UPDATE products
        SET status = 'AVAILABLE',
            updated_at = NOW()
        WHERE id = $1
          AND status = 'RESERVED'
          AND NOT EXISTS (
            SELECT 1
            FROM orders
            WHERE orders.product_id = products.id
              AND orders.status IN ('PENDING', 'CONFIRMED')
          )
        `,
        [candidate.product_id]
      );
    }

    return expiredCount;
  });
}