-- Allow only one pending M-Pesa payment per order.
CREATE UNIQUE INDEX IF NOT EXISTS
    idx_payments_one_pending_per_order
ON payments(order_id)
WHERE status = 'PENDING';
-- Allow only one successful payment per order.
CREATE UNIQUE INDEX IF NOT EXISTS
    idx_payments_one_success_per_order
ON payments(order_id)
WHERE status = 'SUCCESS';