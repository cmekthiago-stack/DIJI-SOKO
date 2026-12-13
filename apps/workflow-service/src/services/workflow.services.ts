
import {
  createConsumer,
  logger,
  runConsumer,
  TOPICS,
  AppError,
} from "shared";

import type { DomainEvent } from "../utils/types";
import * as workflowRepo from "../repositories/workflow.repositories";
import { convertToPublicWorkflow } from "../utils/workflow.utils";

async function handleDomainEvent(rawData: DomainEvent) {
  if (!rawData.eventType || !rawData.productId || !rawData.userId) {
    logger.warn({ rawData }, "invalid domain event");
    return;
  }

  const workflow = await workflowRepo.createWorkflow({
    productId: rawData.productId,
    eventType: rawData.eventType,
    message: rawData.message || rawData.eventType,
    createdBy: rawData.userId,
  });

  logger.info(
    {
      workflowId: workflow.id,
      eventType: workflow.event_type,
    },
    "product workflow row created",
  );
}

export async function startKafka() {
  const consumer = await createConsumer(
    "workflow-service",
    "workflow-service-group",
  );

  void runConsumer(
    consumer,
    [TOPICS.TASK_EVENTS, TOPICS.MEDIA_EVENTS],
    async ({ message }) => {
      const value = message.value?.toString();
      if (!value) return;

      try {
        await handleDomainEvent(JSON.parse(value) as DomainEvent);
      } catch (err) {
        logger.error({ err }, "workflow consumer failed");
      }
    },
  );
}

export async function listWorkflowsByTask(
  productId: string,
  userId: string,
  role: string,
) {
  const product = await workflowRepo.findProductOwner(productId);

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  if (role !== "ADMIN" && product.seller_id !== userId) {
    throw new AppError("Forbidden", 403);
  }

  const rows = await workflowRepo.listWorkflowsByProductId(productId);

  return rows.map(convertToPublicWorkflow);
}