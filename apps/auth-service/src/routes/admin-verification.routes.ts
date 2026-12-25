import { Router } from "express";
import { validateBody } from "shared";
import { sellerVerificationReviewSchema } from "../schemas/auth.schemas";
import * as adminVerificationController from "../controllers/admin-verification.controller";

const router = Router();

router.get(
  "/seller-verifications/pending",
  adminVerificationController.getPendingVerifications
);

router.patch(
  "/seller-verifications/:id/review",
  validateBody(sellerVerificationReviewSchema),
  adminVerificationController.reviewVerification
);

export default router;