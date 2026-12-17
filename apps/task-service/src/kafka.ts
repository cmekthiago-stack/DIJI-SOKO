
import { randomUUID } from "node:crypto";
import { createProducer, publishJson, TOPICS } from "shared";

let producer: Awaited<ReturnType<typeof createProducer>> | null = null;
let kafkaConnected = false;

export async function initKafka() {
  if (kafkaConnected) {
    return;
  }

  const newProducer = await createProducer("task-service");

  newProducer.on(newProducer.events.DISCONNECT, () => {
    kafkaConnected = false;
    producer = null;
  });

  producer = newProducer;
  kafkaConnected = true;
}

export async function ensureKafkaConnected() {
  if (producer) {
    return;
  }

  await initKafka();
}

export async function publishTaskEvent(
  productId: string,
  userId: string,
  eventType: string,
  message: string
) {
  await ensureKafkaConnected();

  if (!producer) {
    throw new Error("Kafka producer has not been initialized");
  }

  const eventId = randomUUID();

  await publishJson(
    producer,
    TOPICS.TASK_EVENTS,
    {
      eventId,
      eventType,
      productId,
      userId,
      message,
      timestamp: new Date().toISOString(),
    },
    productId,
  );
}

export async function publishOutboxEvent(
  topic: string,
  payload: Record<string, unknown>,
  key?: string | null
) {
  await ensureKafkaConnected();

  if (!producer) {
    throw new Error("Kafka producer has not been initialized");
  }

  await publishJson(
    producer,
    topic,
    payload,
    key ?? undefined
  );
}
