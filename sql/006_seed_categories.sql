INSERT INTO categories (name, description)
VALUES
    ('Electronics', 'Phones, computers and electronic devices'),
    ('Clothing', 'New and second-hand clothing'),
    ('Furniture', 'Household and office furniture'),
    ('Books', 'Books and learning materials'),
    ('Home Appliances', 'Appliances and household equipment'),
    ('Sports', 'Sports equipment and accessories'),
    ('Beauty', 'Beauty and personal care products'),
    ('Other', 'Products that do not fit other categories')
ON CONFLICT (name) DO NOTHING;