
import { Router } from "express";
import { validateBody } from "shared";

import { updateFulfillmentSchema } from "../schemas/fulfillment.schemas";
import * as fulfillmentController from "../controllers/fulfillment.controller";

const router = Router();

// Buyer or seller views fulfillment details and history.
router.get(
  "/:id/fulfillment",
  fulfillmentController.getMyFulfillment
);

// Seller updates fulfillment progress.
router.patch(
  "/:id/fulfillment",
  validateBody(updateFulfillmentSchema),
  fulfillmentController.updateMyFulfillment
);

// Buyer confirms receipt.
router.post(
  "/:id/fulfillment/confirm",
  fulfillmentController.confirmMyReceipt
);

export default router;
