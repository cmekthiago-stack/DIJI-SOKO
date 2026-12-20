
import { Router } from "express";
import { validateBody } from "shared";
import { createOrderSchema } from "../schemas/order.schemas";
import * as orderController from "../controllers/order.controller";

const router = Router();

router.post(
  "/",
  validateBody(createOrderSchema),
  orderController.createOrder
);

router.get("/", orderController.listMyOrders);

router.patch("/:id/cancel", orderController.cancelMyOrder);

router.get("/:id", orderController.getMyOrder);

export default router;