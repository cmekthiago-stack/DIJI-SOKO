
CREATE TABLE IF NOT EXISTS seller_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    seller_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    verification_reference TEXT NOT NULL,

    business_name TEXT,

    description TEXT,

    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED')),

    reviewed_by UUID
        REFERENCES users(id),

    review_notes TEXT,

    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    reviewed_at TIMESTAMPTZ,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seller_verifications_seller
    ON seller_verifications(seller_id);

CREATE INDEX IF NOT EXISTS idx_seller_verifications_status
    ON seller_verifications(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_seller_verifications_one_pending
    ON seller_verifications(seller_id)
    WHERE status = 'PENDING';