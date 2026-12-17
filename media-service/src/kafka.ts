
import { createProducer, publishJsonSafe, TOPICS } from "shared";
import { randomUUID } from "node:crypto";

let producer: Awaited<ReturnType<typeof createProducer>> | null = null;

export async function initKafka() {
  producer = await createProducer("media-service");
}

export async function publishProductImageEvent(
  productId: string,
  userId: string
) {
  await publishJsonSafe(
    producer,
    TOPICS.MEDIA_EVENTS,
    {
      eventId: randomUUID(),
      eventType: "product.image.uploaded",
      productId,
      userId,
      message: "Product image uploaded",
      timestamp: new Date().toISOString(),
    },
    productId
  );
}
