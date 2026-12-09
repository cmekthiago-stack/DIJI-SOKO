CREATE TABLE IF NOT EXISTS product_workflows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    product_id UUID NOT NULL
        REFERENCES products(id) ON DELETE CASCADE,

    event_type TEXT NOT NULL,

    message TEXT NOT NULL,

    created_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX IF NOT EXISTS idx_product_workflows_product_id
    ON product_workflows(product_id);