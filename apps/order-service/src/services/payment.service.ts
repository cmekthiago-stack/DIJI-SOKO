import { queryStkPush } from "../utils/mpesa";
import { AppError } from "shared";
import * as orderRepository from "../repositories/order.repository";
import * as paymentRepository from "../repositories/payment.repository";
import {
  initiateStkPush,
  MpesaRequestError,
} from "../utils/mpesa";

export async function initiateOrderPayment(input: {
  orderId: string;
  buyerId: string;
  phoneNumber: string;
}) {
  // Confirm that the order exists.
  const order = await orderRepository.findOrderById(input.orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  // Only the buyer who created the order can pay for it.
  if (order.buyer_id !== input.buyerId) {
    throw new AppError("You cannot pay for this order", 403);
  }

  // Only pending orders can be paid for.
  if (order.status !== "PENDING") {
    throw new AppError("This order is not pending", 409);
  }

  // Check the order expiry.
  if (new Date(order.expires_at).getTime() <= Date.now()) {
    throw new AppError("This order has expired", 409);
  }

  // Create a pending payment using the amount stored in the order.
  const payment = await paymentRepository.createPayment({
    orderId: order.id,
    amount: Number(order.amount),
  });
    // Request an M-Pesa STK Push.
  let stkResponse;

  try {
    stkResponse = await initiateStkPush({
      phoneNumber: input.phoneNumber,
      amount: Number(order.amount),
      accountReference: order.id.slice(0, 12),
      transactionDesc: "Marketplace",
    });
  } catch (error) {
    if (
      error instanceof MpesaRequestError &&
      error.outcomeUnknown
    ) {
      await paymentRepository.markPaymentForReconciliation(
        payment.id
      );
    } else {
      await paymentRepository.markPaymentFailed(payment.id);
    }

    throw error;
  }

 if (stkResponse.ResponseCode !== "0") {
  await paymentRepository.markPaymentFailed(payment.id);

  throw new AppError(
    "M-Pesa did not accept the payment request",
    502
  );
}

if (!stkResponse.CheckoutRequestID) {
  await paymentRepository.markPaymentForReconciliation(
    payment.id
  );

  throw new AppError(
    "M-Pesa accepted the request but returned no checkout ID. Payment requires reconciliation.",
    502
  );
}

    // Connect the M-Pesa request to our payment record.
    const updatedPayment =
      await paymentRepository.saveCheckoutRequestId(
        payment.id,
        stkResponse.CheckoutRequestID
      );

    return {
      payment: updatedPayment,
      checkoutRequestId: stkResponse.CheckoutRequestID,
      customerMessage: stkResponse.CustomerMessage,
    };
  }
export async function checkOrderPaymentStatus(input: {
  orderId: string;
  buyerId: string;
}) {
  const order = await orderRepository.findOrderById(input.orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  if (order.buyer_id !== input.buyerId) {
    throw new AppError("You cannot view this payment", 403);
  }

  const payment = await paymentRepository.findPaymentByOrderId(
    order.id
  );

  if (!payment) {
    throw new AppError("No payment found for this order", 404);
  }

  if (!payment.checkout_request_id) {
    return {
      payment,
      queryResult: null,
      message: "No M-Pesa checkout request ID is available yet.",
    };
  }

  if (
    payment.status === "SUCCESS" ||
    payment.status === "FAILED" ||
    payment.status === "CANCELLED" ||
    payment.status === "RECONCILIATION_REQUIRED"
  ) {
    return {
      payment,
      queryResult: null,
      message:
        payment.status === "RECONCILIATION_REQUIRED"
          ? "This payment requires reconciliation before further processing."
          : "This payment already has a final status.",
    };
  }

  const queryResult = await queryStkPush(
  payment.checkout_request_id
);

// Reconcile the confirmed no-response result.
if (
  queryResult.ResponseCode === "0" &&
  queryResult.ResultCode === "1037"
) {
    await paymentRepository.markCheckoutPaymentForReconciliation(
    payment.id,
    payment.checkout_request_id
  );

  const updatedPayment =
    await paymentRepository.findPaymentByOrderId(order.id);

  return {
    payment: updatedPayment,
    queryResult,
    message:
      "Safaricom reported no customer response. The payment has been flagged for reconciliation and requires further review.",
  };
}

return {
  payment,
  queryResult,
  message:
    "M-Pesa status checked. Awaiting callback or further reconciliation.",
};
}