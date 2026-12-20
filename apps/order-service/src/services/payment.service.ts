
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

    if (
      stkResponse.ResponseCode !== "0" ||
      !stkResponse.CheckoutRequestID
    ) {
      throw new AppError(
        "M-Pesa did not accept the payment request",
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
