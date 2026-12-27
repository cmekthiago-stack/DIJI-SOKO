
CREATE TABLE order_fulfillment (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL UNIQUE
        REFERENCES orders(id) ON DELETE RESTRICT,

    status TEXT NOT NULL DEFAULT 'AWAITING_SELLER'
        CHECK (
            status IN (
                'AWAITING_SELLER',
                'PROCESSING',
                'READY_FOR_HANDOVER',
                'COMPLETED'
            )
        ),

    fulfillment_method TEXT
        CHECK (
            fulfillment_method IN (
                'SELLER_PICKUP',
                'AGREED_MEETING',
                'SELLER_DELIVERY'
            )
        ),

    buyer_confirmed_at TIMESTAMPTZ,
    seller_confirmed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (
        (status = 'COMPLETED' AND buyer_confirmed_at IS NOT NULL)
        OR
        (status <> 'COMPLETED' AND buyer_confirmed_at IS NULL)
    )
);

CREATE INDEX idx_order_fulfillment_status
    ON order_fulfillment(status);

CREATE TABLE order_fulfillment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    fulfillment_id UUID NOT NULL
        REFERENCES order_fulfillment(id) ON DELETE RESTRICT,

    previous_status TEXT
        CHECK (
            previous_status IS NULL
            OR previous_status IN (
                'AWAITING_SELLER',
                'PROCESSING',
                'READY_FOR_HANDOVER',
                'COMPLETED'
            )
        ),

    new_status TEXT NOT NULL
        CHECK (
            new_status IN (
                'AWAITING_SELLER',
                'PROCESSING',
                'READY_FOR_HANDOVER',
                'COMPLETED'
            )
        ),

    actor_type TEXT NOT NULL
        CHECK (actor_type IN ('USER', 'SYSTEM')),

    changed_by UUID
        REFERENCES users(id) ON DELETE RESTRICT,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (
        (actor_type = 'SYSTEM' AND changed_by IS NULL)
        OR
        (actor_type = 'USER' AND changed_by IS NOT NULL)
    )
);

CREATE INDEX idx_order_fulfillment_history_fulfillment
    ON order_fulfillment_history(fulfillment_id);

-- Create fulfillment records for existing confirmed orders.
INSERT INTO order_fulfillment (order_id, status)
SELECT id, 'AWAITING_SELLER'
FROM orders
WHERE status = 'CONFIRMED'
ON CONFLICT (order_id) DO NOTHING;

-- Record that these initial records were created by the migration.
INSERT INTO order_fulfillment_history (
    fulfillment_id,
    previous_status,
    new_status,
    actor_type,
    changed_by,
    notes
)
SELECT
    f.id,
    NULL,
    'AWAITING_SELLER',
    'SYSTEM',
    NULL,
    'Initial fulfillment record created during migration 014.'
FROM order_fulfillment f
JOIN orders o ON o.id = f.order_id
WHERE o.status = 'CONFIRMED'
AND NOT EXISTS (
    SELECT 1
    FROM order_fulfillment_history h
    WHERE h.fulfillment_id = f.id
);
