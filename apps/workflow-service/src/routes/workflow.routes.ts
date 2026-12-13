
import { Router } from "express";
import * as workflowController from "../controllers/workflow.controller";

const router = Router();

router.get(
  "/products/:productId/workflows",
  workflowController.listWorkflowsByTask
);

export default router;