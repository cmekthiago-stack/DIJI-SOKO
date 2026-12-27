
import { getPool, withTransaction, AppError } from "shared";

export type Payment = {
  id: string;
  order_id: string;
  provider: "MPESA";
  amount: string;
  currency: string;
  status:
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "CANCELLED"
  | "RECONCILIATION_REQUIRED";
  provider_reference: string | null;
  checkout_request_id: string | null;
  created_at: Date;
  updated_at: Date;
};



export async function createPayment(input: {
  orderId: string;
  amount: number;
}): Promise<Payment> {
  const pool = getPool();

  try {
    const result = await pool.query<Payment>(
      `
      INSERT INTO payments (
        order_id,
        provider,
        amount,
        currency,
        status
      )
      VALUES ($1, 'MPESA', $2, 'KES', 'PENDING')
      RETURNING *
      `,
      [input.orderId, input.amount]
    );

    const payment = result.rows[0];

    if (!payment) {
      throw new AppError("Failed to create payment", 500);
    }

    return payment;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new AppError(
        "An active, successful, or unresolved payment already exists for this order",
        409
      );
    }

    throw error;
  }
}



export async function findPaymentByCheckoutRequestId(
  checkoutRequestId: string
): Promise<Payment | null> {
  const pool = getPool();

  const result = await pool.query<Payment>(
    `
    SELECT *
    FROM payments
    WHERE checkout_request_id = $1
    LIMIT 1
    `,
    [checkoutRequestId]
  );

  return result.rows[0] ?? null;
}


export async function saveCheckoutRequestId(
  paymentId: string,
  checkoutRequestId: string
): Promise<Payment> {
  const pool = getPool();

  const result = await pool.query<Payment>(
    `
    UPDATE payments
    SET checkout_request_id = $1,
        updated_at = NOW()
    WHERE id = $2
      AND status = 'PENDING'
      AND checkout_request_id IS NULL
    RETURNING *
    `,
    [checkoutRequestId, paymentId]
  );

  const payment = result.rows[0];

  if (!payment) {
    throw new AppError(
      "Could not save the M-Pesa checkout request ID",
      409
    );
  }

  return payment;
}


export type MpesaCallbackResult = {
  checkoutRequestId: string;
  resultCode: number;
  receiptNumber?: string;
  amount?: number;
};


export async function processMpesaCallback(
  callback: MpesaCallbackResult
): Promise<void> {
  await withTransaction(async (client) => {
    // 1. Find payment without locking it.
    const initialPaymentResult = await client.query<Payment>(
      `
      SELECT *
      FROM payments
      WHERE checkout_request_id = $1
      `,
      [callback.checkoutRequestId]
    );

    const initialPayment = initialPaymentResult.rows[0];

    if (!initialPayment) {
      throw new AppError("Payment not found", 404);
    }

    // 2. Find the product belonging to this order.
    const orderInfoResult = await client.query<{
      product_id: string;
    }>(
      `
      SELECT product_id
      FROM orders
      WHERE id = $1
      `,
      [initialPayment.order_id]
    );

    const orderInfo = orderInfoResult.rows[0];

    if (!orderInfo) {
      throw new AppError("Order not found", 404);
    }

    // 3. Lock the product first.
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
      [orderInfo.product_id]
    );

    const product = productResult.rows[0];

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    // 4. Lock the order second.
    const orderResult = await client.query<{
      id: string;
      status: string;
      expires_at: Date;
    }>(
      `
      SELECT id, status, expires_at
      FROM orders
      WHERE id = $1
      FOR UPDATE
      `,
      [initialPayment.order_id]
    );

    const order = orderResult.rows[0];

    if (!order) {
      throw new AppError("Order not found", 404);
    }

    // 5. Lock the payment last.
    const paymentResult = await client.query<Payment>(
      `
      SELECT *
      FROM payments
      WHERE checkout_request_id = $1
      FOR UPDATE
      `,
      [callback.checkoutRequestId]
    );

    const payment = paymentResult.rows[0];

    if (!payment) {
      throw new AppError("Payment not found", 404);
    }

    // Preserve evidence from successful callbacks received after
    // a payment has already entered reconciliation.
    if (payment.status === "RECONCILIATION_REQUIRED") {
      // Do not change the reconciliation status for unsuccessful callbacks.
      if (callback.resultCode !== 0) {
        return;
      }

      // Verify payment amount.
      if (
        callback.amount === undefined ||
        Number(payment.amount) !== callback.amount
      ) {
        throw new AppError("Payment amount does not match", 409);
      }

      // Verify receipt number.
      if (!callback.receiptNumber?.trim()) {
        throw new AppError("Missing M-Pesa receipt number", 400);
      }

      // Save the receipt without overwriting an existing receipt.
      const receiptResult = await client.query(
        `
        UPDATE payments
        SET provider_reference = COALESCE(provider_reference, $1),
            updated_at = NOW()
        WHERE id = $2
          AND (
            provider_reference IS NULL
            OR provider_reference = $1
          )
        RETURNING id
        `,
        [callback.receiptNumber.trim(), payment.id]
      );

      if (receiptResult.rows.length === 0) {
        throw new AppError(
          "Conflicting M-Pesa receipt for reconciliation payment",
          409
        );
      }

      // Ensure that the reconciliation case exists.
      await client.query(
        `
        INSERT INTO payment_reconciliation_cases (payment_id)
        VALUES ($1)
        ON CONFLICT (payment_id) DO NOTHING
        `,
        [payment.id]
      );

      return;
    }

    // Ignore other callbacks already processed.
    if (payment.status !== "PENDING") {
      return;
    }

    // Handle unsuccessful M-Pesa transactions.
    if (callback.resultCode !== 0) {
      await client.query(
        `
        UPDATE payments
        SET status = 'FAILED',
            updated_at = NOW()
        WHERE id = $1
        `,
        [payment.id]
      );

      return;
    }

    // Verify payment amount.
    if (
      callback.amount === undefined ||
      Number(payment.amount) !== callback.amount
    ) {
      throw new AppError("Payment amount does not match", 409);
    }

    // Verify receipt number.
    if (!callback.receiptNumber?.trim()) {
      throw new AppError("Missing M-Pesa receipt number", 400);
    }

    // Check whether the order is still valid.
    const expiryResult = await client.query<{
      is_valid: boolean;
    }>(
      `
      SELECT expires_at > NOW() AS is_valid
      FROM orders
      WHERE id = $1
      `,
      [order.id]
    );

    const isOrderValid =
      order.status === "PENDING" &&
      expiryResult.rows[0]?.is_valid === true &&
      product.status === "RESERVED";

    // Payment succeeded, but the order cannot be confirmed.
    if (!isOrderValid) {
      const reconciliationResult = await client.query(
        `
        UPDATE payments
        SET status = 'RECONCILIATION_REQUIRED',
            provider_reference = $1,
            updated_at = NOW()
        WHERE id = $2
        RETURNING id
        `,
        [callback.receiptNumber, payment.id]
      );

      if (reconciliationResult.rows.length > 0) {
        await client.query(
          `
          INSERT INTO payment_reconciliation_cases (payment_id)
          VALUES ($1)
          ON CONFLICT (payment_id) DO NOTHING
          `,
          [reconciliationResult.rows[0].id]
        );
      }

      return;
    }

    // Record successful payment.
    await client.query(
      `
      UPDATE payments
      SET status = 'SUCCESS',
          provider_reference = $1,
          updated_at = NOW()
      WHERE id = $2
      `,
      [callback.receiptNumber, payment.id]
    );

    // Confirm the order.
    await client.query(
      `
      UPDATE orders
      SET status = 'CONFIRMED',
          updated_at = NOW()
      WHERE id = $1
        AND status = 'PENDING'
      `,
      [order.id]
    );
    // Create the initial fulfillment record.
    const fulfillmentResult = await client.query<{ id: string }>(
      `
      INSERT INTO order_fulfillment (
        order_id,
        status
      )
      VALUES ($1, 'AWAITING_SELLER')
      ON CONFLICT (order_id) DO NOTHING
      RETURNING id
      `,
      [order.id]
    );

    // Record the initial system-generated fulfillment event.
    if (fulfillmentResult.rows[0]) {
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
        VALUES (
          $1,
          NULL,
          'AWAITING_SELLER',
          'SYSTEM',
          NULL,
          $2
        )
        `,
        [
          fulfillmentResult.rows[0].id,
          'Fulfillment automatically created after successful payment.'
        ]
      );
    }
  });
}
export async function markPaymentFailed(
  paymentId: string
): Promise<void> {
  const pool = getPool();

  await pool.query(
    `
    UPDATE payments
    SET status = 'FAILED',
        updated_at = NOW()
    WHERE id = $1
      AND status = 'PENDING'
      AND checkout_request_id IS NULL
    `,
    [paymentId]
  );
}
export async function markPaymentForReconciliation(
  paymentId: string
): Promise<void> {
  await withTransaction(async (client) => {
    const result = await client.query(
      `
      UPDATE payments
      SET status = 'RECONCILIATION_REQUIRED',
          updated_at = NOW()
      WHERE id = $1
        AND status = 'PENDING'
        AND checkout_request_id IS NULL
      RETURNING id
      `,
      [paymentId]
    );

    if (result.rows.length > 0) {
      await client.query(
        `
        INSERT INTO payment_reconciliation_cases (payment_id)
        VALUES ($1)
        ON CONFLICT (payment_id) DO NOTHING
        `,
        [result.rows[0].id]
      );
    }
  });
}

export async function markCheckoutPaymentForReconciliation(
  paymentId: string,
  checkoutRequestId: string
): Promise<void> {
  await withTransaction(async (client) => {
    const result = await client.query(
      `
      UPDATE payments
      SET status = 'RECONCILIATION_REQUIRED',
          updated_at = NOW()
      WHERE id = $1
        AND checkout_request_id = $2
        AND status = 'PENDING'
      RETURNING id
      `,
      [paymentId, checkoutRequestId]
    );

    if (result.rows.length > 0) {
      await client.query(
        `
        INSERT INTO payment_reconciliation_cases (payment_id)
        VALUES ($1)
        ON CONFLICT (payment_id) DO NOTHING
        `,
        [result.rows[0].id]
      );
    }
  });
}

export async function findPaymentByOrderId(
  orderId: string
): Promise<Payment | null> {
  const pool = getPool();

  const result = await pool.query<Payment>(
    `
    SELECT *
    FROM payments
    WHERE order_id = $1
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [orderId]
  );

  return result.rows[0] ?? null;
}
