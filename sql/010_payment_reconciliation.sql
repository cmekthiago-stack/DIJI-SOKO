-- Allow successful payments that need manual reconciliation.
ALTER TABLE payments
DROP CONSTRAINT IF EXISTS payments_status_check;

ALTER TABLE payments
ADD CONSTRAINT payments_status_check
CHECK (
    status IN (
        'PENDING',
        'SUCCESS',
        'FAILED',
        'CANCELLED',
        'RECONCILIATION_REQUIRED'
    )
);