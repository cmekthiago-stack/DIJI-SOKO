ALTER TABLE outbox_events
ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_outbox_events_processing
ON outbox_events (locked_at)
WHERE status = 'PROCESSING';