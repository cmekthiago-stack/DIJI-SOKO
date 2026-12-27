
-- Admin payment reconciliation cases.
-- Each unresolved payment can have one reconciliation case.

CREATE TABLE IF NOT EXISTS payment_reconciliation_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    payment_id UUID NOT NULL UNIQUE
        REFERENCES payments(id) ON DELETE RESTRICT,

    status TEXT NOT NULL DEFAULT 'OPEN'
        CHECK (status IN ('OPEN', 'RESOLVED', 'ESCALATED')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create cases for payments already awaiting reconciliation.

INSERT INTO payment_reconciliation_cases (payment_id)
SELECT id
FROM payments
WHERE status = 'RECONCILIATION_REQUIRED'
ON CONFLICT (payment_id) DO NOTHING;

-- Preserve every administrative decision as an audit record.

CREATE TABLE IF NOT EXISTS payment_reconciliation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    case_id UUID NOT NULL
        REFERENCES payment_reconciliation_cases(id) ON DELETE RESTRICT,

    admin_id UUID NOT NULL
        REFERENCES users(id) ON DELETE RESTRICT,

    decision TEXT NOT NULL
        CHECK (
            decision IN (
                'INVESTIGATION_STARTED',
                'REFUND_REQUESTED',
                'REFUND_INITIATED',
                'REFUND_CONFIRMED',
                'PAYMENT_VERIFIED',
                'ESCALATED'
            )
        ),

    notes TEXT NOT NULL
        CHECK (length(trim(notes)) > 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reconciliation_cases_status
    ON payment_reconciliation_cases(status, created_at);

CREATE INDEX IF NOT EXISTS idx_reconciliation_history_case
    ON payment_reconciliation_history(case_id, created_at);
