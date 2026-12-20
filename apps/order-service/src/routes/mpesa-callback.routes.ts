
import { Router } from "express";
import * as mpesaCallbackController from "../controllers/mpesa-callback.controller";

const router = Router();

router.post(
  "/callback",
  mpesaCallbackController.handleMpesaCallback
);

export default router;
