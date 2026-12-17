
import type { PoolClient } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { withTransaction, getPool } from "shared";

interface OutboxEvent {
  id: string;
  event_id: string;
  topic: string;
  message_key: string | null;
  payload: Record<string, unknown>;
  attempts: number;
}

export async function createOutboxEvent(
  client: PoolClient,
  input: {
    topic: string;
    messageKey: string;
    payload: Record<string, unknown>;
  }
) {
  const eventId = randomUUID();

  await client.query(
    `
    INSERT INTO outbox_events (
      event_id,
      topic,
      message_key,
      payload
    )
    VALUES ($1, $2, $3, $4)
    `,
    [
      eventId,
      input.topic,
      input.messageKey,
      JSON.stringify({
        ...input.payload,
        eventId,
      }),
    ]
  );

  return eventId;
}

export async function claimOutboxEvents(
  batchSize = 10
): Promise<OutboxEvent[]> {
  return withTransaction(async (client) => {
    const result = await client.query<OutboxEvent>(
      `
      WITH candidates AS (
        SELECT id
        FROM outbox_events
        WHERE status = 'PENDING'
           OR (
             status = 'PROCESSING'
             AND locked_at < NOW() - INTERVAL '5 minutes'
           )
        ORDER BY created_at
        LIMIT $1
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events AS events
      SET
        status = 'PROCESSING',
        locked_at = NOW(),
        attempts = events.attempts + 1
      FROM candidates
      WHERE events.id = candidates.id
      RETURNING
        events.id,
        events.event_id,
        events.topic,
        events.message_key,
        events.payload,
        events.attempts
      `,
      [batchSize]
    );

    return result.rows;
  });
}

export async function markOutboxEventPublished(id: string) {
  const pool = getPool();

  await pool.query(
    `
    UPDATE outbox_events
    SET
      status = 'PUBLISHED',
      published_at = NOW(),
      locked_at = NULL,
      last_error = NULL
    WHERE id = $1
    `,
    [id]
  );
}

export async function markOutboxEventFailed(
  id: string,
  error: unknown
) {
  const pool = getPool();

  const errorMessage =
    error instanceof Error ? error.message : String(error);

  await pool.query(
    `
    UPDATE outbox_events
    SET
      status = 'PENDING',
      locked_at = NULL,
      last_error = $2
    WHERE id = $1
    `,
    [id, errorMessage]
  );
}
