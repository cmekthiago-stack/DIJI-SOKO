
import { createProducer, publishJsonSafe, TOPICS } from "shared";

let producer: Awaited<ReturnType<typeof createProducer>> | null = null;

export async function initKafka() {
  producer = await createProducer("task-service");
}

export async function publishTaskEvent(productId: string, userId: string) {
  if (!producer) {
    throw new Error("Kafka producer has not been initialized");
  }

  await publishJsonSafe(
    producer,
    TOPICS.TASK_EVENTS,
    {
      eventType: "product.created",
      productId,
      userId,
      message: "Product created successfully",
      timestamp: new Date().toISOString(),
    },
    productId,
  );
}
