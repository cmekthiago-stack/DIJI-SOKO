CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    buyer_id UUID NOT NULL
        REFERENCES users(id),

    product_id UUID NOT NULL
        REFERENCES products(id),

    amount NUMERIC(12, 2) NOT NULL
        CHECK (amount > 0),

    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN (
            'PENDING',
            'CONFIRMED',
            'CANCELLED',
            'COMPLETED',
            'EXPIRED'
        )),

    expires_at TIMESTAMPTZ NOT NULL
        DEFAULT (NOW() + INTERVAL '30 minutes'),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX IF NOT EXISTS idx_orders_buyer_id
    ON orders(buyer_id);

CREATE INDEX IF NOT EXISTS idx_orders_product_id
    ON orders(product_id);

CREATE INDEX IF NOT EXISTS idx_orders_status
    ON orders(status);

CREATE INDEX IF NOT EXISTS idx_orders_expires_at
    ON orders(expires_at);


-- Only one active order per product at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_one_active_per_product
    ON orders(product_id)
    WHERE status IN ('PENDING', 'CONFIRMED');


-- A product can only have one completed sale
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_one_completed_sale
    ON orders(product_id)
    WHERE status = 'COMPLETED';