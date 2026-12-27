import * as fulfillmentRepository from "../repositories/fulfillment.repository";
import { AppError } from "shared";

import type {
  FulfillmentStatus,
  FulfillmentMethod,
} from "../utils/types";

// Retrieve fulfillment details and history for the buyer or seller.
export async function getMyFulfillment(
  orderId: string,
  userId: string
) {
  if (!userId) {
    throw new AppError("Missing user identity", 401);
  }

  if (!orderId) {
    throw new AppError("Order ID is required", 400);
  }

  const fulfillment =
    await fulfillmentRepository.findFulfillmentByOrderId(orderId);

  if (!fulfillment) {
    throw new AppError("Fulfillment record not found", 404);
  }

  const isBuyer = fulfillment.buyer_id === userId;
  const isSeller = fulfillment.seller_id === userId;

  if (!isBuyer && !isSeller) {
    throw new AppError("Forbidden", 403);
  }

  const history =
    await fulfillmentRepository.listFulfillmentHistory(
      fulfillment.id
    );

  return {
    fulfillment,
    history,
  };
}

// Seller progresses fulfillment.
export async function updateMyFulfillment(input: {
  orderId: string;
  sellerId: string;
  status: "PROCESSING" | "READY_FOR_HANDOVER";
  fulfillmentMethod: FulfillmentMethod;
  notes?: string;
}) {
  if (!input.sellerId) {
    throw new AppError("Missing seller identity", 401);
  }

  if (!input.orderId) {
    throw new AppError("Order ID is required", 400);
  }

  const allowedStatuses: FulfillmentStatus[] = [
    "PROCESSING",
    "READY_FOR_HANDOVER",
  ];

  if (!allowedStatuses.includes(input.status)) {
    throw new AppError("Invalid fulfillment status", 400);
  }

  const allowedMethods: FulfillmentMethod[] = [
    "SELLER_PICKUP",
    "AGREED_MEETING",
    "SELLER_DELIVERY",
  ];

  if (!allowedMethods.includes(input.fulfillmentMethod)) {
    throw new AppError("Invalid fulfillment method", 400);
  }

  return fulfillmentRepository.updateSellerFulfillment(input);
}

// Buyer confirms receipt.
export async function confirmMyReceipt(
  orderId: string,
  buyerId: string
) {
  if (!buyerId) {
    throw new AppError("Missing buyer identity", 401);
  }

  if (!orderId) {
    throw new AppError("Order ID is required", 400);
  }

  return fulfillmentRepository.confirmBuyerReceipt({
    orderId,
    buyerId,
  });
}