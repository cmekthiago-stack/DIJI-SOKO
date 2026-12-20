
import * as orderRepository from "../repositories/order.repository";
import { AppError } from "shared";

export async function cancelMyOrder(
  orderId: string,
  buyerId: string
) {
  if (!buyerId) {
    throw new AppError("Missing buyer identity", 401);
  }

  if (!orderId) {
    throw new AppError("Order ID is required", 400);
  }

  return orderRepository.cancelOrder(orderId, buyerId);
}

export async function createOrder(
  productId: string,
  buyerId: string
) {
  if (!buyerId) {
    throw new AppError("Missing buyer identity", 401);
  }

  if (!productId) {
    throw new AppError("Product ID is required", 400);
  }

  return orderRepository.createOrder({
    buyerId,
    productId
  });
}

export async function listMyOrders(buyerId: string) {
  if (!buyerId) {
    throw new AppError("Missing buyer identity", 401);
  }

  return orderRepository.listOrdersByBuyer(buyerId);
}

export async function getMyOrder(
  orderId: string,
  buyerId: string
) {
  if (!buyerId) {
    throw new AppError("Missing buyer identity", 401);
  }

  if (!orderId) {
    throw new AppError("Order ID is required", 400);
  }

  const order = await orderRepository.findOrderById(orderId);

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  if (order.buyer_id !== buyerId) {
    throw new AppError("Forbidden", 403);
  }

  return order;
}
