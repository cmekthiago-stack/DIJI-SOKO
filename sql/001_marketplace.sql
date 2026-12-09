CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- PRODUCTS

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    title TEXT NOT NULL,
    description TEXT NOT NULL,

    price NUMERIC(12, 2) NOT NULL CHECK (price > 0),

    condition TEXT NOT NULL
        CHECK (condition IN ('NEW', 'USED')),

    category_id UUID NOT NULL
        REFERENCES categories(id),

    seller_id UUID NOT NULL
        REFERENCES users(id),

    status TEXT NOT NULL DEFAULT 'AVAILABLE'
        CHECK (status IN (
            'AVAILABLE',
            'RESERVED',
            'SOLD',
            'REMOVED'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- INDEXES

CREATE INDEX IF NOT EXISTS idx_products_seller_id
    ON products(seller_id);

CREATE INDEX IF NOT EXISTS idx_products_category_id
    ON products(category_id);

CREATE INDEX IF NOT EXISTS idx_products_status
    ON products(status);