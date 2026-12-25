import { Router } from "express";
import { validateBody } from "shared";
import { initiatePaymentSchema } from "../schemas/order.schemas";
import * as paymentController from "../controllers/payment.controller";

const router = Router();

router.post(
  "/orders/:id/stk-push",
  validateBody(initiatePaymentSchema),
  paymentController.initiateOrderPayment
);
router.get(
  "/orders/:id/status",
  paymentController.checkOrderPaymentStatus
);

export default router;