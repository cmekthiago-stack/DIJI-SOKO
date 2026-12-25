import { Router } from "express";
import { validateBody } from "shared";
import { sellerVerificationSchema } from "../schemas/auth.schemas";
import * as sellerVerificationController from "../controllers/seller-verification.controller";

const router = Router();

router.post(
  "/seller-verification",
  validateBody(sellerVerificationSchema),
  sellerVerificationController.submitVerification
);

router.get(
  "/seller-verification/me",
  sellerVerificationController.getMyVerificationStatus
);

export default router;