
import {
  logger,
} from "shared";

import {
  claimOutboxEvents,
  markOutboxEventPublished,
  markOutboxEventFailed,
} from "../repositories/outbox.repository";

import {
  publishOutboxEvent,
  ensureKafkaConnected,
} from "../kafka";

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function startOutboxWorker(): Promise<void> {
  logger.info("Outbox worker started");

  while (true) {
    try {
      await ensureKafkaConnected();
      const events = await claimOutboxEvents(10);

      if (events.length === 0) {
        await sleep(2000);
        continue;
      }

      for (const event of events) {
        try {
          await publishOutboxEvent(
            event.topic,
            event.payload,
            event.message_key
          );

          await markOutboxEventPublished(event.id);

          logger.info(
            { eventId: event.event_id },
            "Outbox event published successfully"
          );
        } catch (error) {
          await markOutboxEventFailed(event.id, error);

          logger.error(
            { error, eventId: event.event_id },
            "Outbox event publishing failed; event returned to PENDING"
          );
        }
      }
        } catch (error) {
      logger.error(
        {
          error: error instanceof Error
            ? {
                message: error.message,
                stack: error.stack,
              }
            : String(error),
        },
        "Outbox worker encountered an error"
      );

      await sleep(5000);
    }
  }
}