
import { createProducer, publishJson, TOPICS } from "shared";

const event = {
  eventId: "e4669069-1e6a-473b-9aae-123826efcdba",
  eventType: "product.created",
  productId: "fe84b255-39d9-4bd8-b56f-b2a3f66d7a95",
  userId: "78a92149-ed97-48ec-befa-b140d6129f2c",
  message: "Product created successfully",
  timestamp: "2026-12-14T10:04:23.703Z",
};

async function main() {
  const producer = await createProducer("duplicate-test");

  try {
    await publishJson(producer, TOPICS.TASK_EVENTS, event, event.productId);
    console.log("First replay published");

    await publishJson(producer, TOPICS.TASK_EVENTS, event, event.productId);
    console.log("Second replay published");
  } finally {
    await producer.disconnect();
  }
}

main().catch((error) => {
  console.error("Replay test failed:", error);
  process.exitCode = 1;
});
