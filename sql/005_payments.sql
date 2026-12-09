CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id),

    provider TEXT NOT NULL DEFAULT 'MPESA'
        CHECK (provider IN ('MPESA')),

    amount NUMERIC(12, 2) NOT NULL
        CHECK (amount > 0),

    currency TEXT NOT NULL DEFAULT 'KES',

    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN (
            'PENDING',
            'SUCCESS',
            'FAILED',
            'CANCELLED'
        )),

    provider_reference TEXT UNIQUE,

    checkout_request_id TEXT UNIQUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX IF NOT EXISTS idx_payments_order_id
    ON payments(order_id);

CREATE INDEX IF NOT EXISTS idx_payments_status
    ON payments(status);