-- Prevent another payment when an order already has
-- a successful payment or a payment requiring reconciliation.

DROP INDEX IF EXISTS idx_payments_one_success_per_order;

CREATE UNIQUE INDEX idx_payments_one_success_per_order
ON payments(order_id)
WHERE status IN ('SUCCESS', 'RECONCILIATION_REQUIRED');