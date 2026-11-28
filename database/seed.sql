-- Hooks-Knots initial seed data

USE hooks_knots;

INSERT IGNORE INTO categories (name, slug, description, status)
VALUES
  ('Bouquets', 'bouquets', 'Everlasting handmade crochet floral arrangements', 'active'),
  ('Flowers', 'flowers', 'Individual stem crochet flowers crafted with love', 'active'),
  ('Plushies', 'plushies', 'Adorable soft stuffed crochet companions', 'active'),
  ('Keychains', 'keychains', 'Cute everyday handmade crochet keychains', 'active'),
  ('Accessories', 'accessories', 'Handmade crochet fashion accessories & charms', 'active'),
  ('Gift Boxes', 'gift-boxes', 'Curated premium crochet gift sets', 'active');

INSERT IGNORE INTO products (category_id, name, slug, description, price, discount_price, stock, sku, status, featured)
SELECT c.id, 'Eternal Rose Bouquet', 'eternal-rose-bouquet', 'Hand-crocheted everlasting rose bouquet wrapped in kraft paper.', 1999.00, 1499.00, 15, 'HK-BQ-001', 'active', TRUE
FROM categories c WHERE c.slug = 'bouquets';

INSERT IGNORE INTO products (category_id, name, slug, description, price, discount_price, stock, sku, status, featured)
SELECT c.id, 'Cozy Bear Plushie', 'cozy-bear-plushie', 'Ultra-soft handmade yarn bear plushie.', 899.00, NULL, 18, 'HK-PL-002', 'active', TRUE
FROM categories c WHERE c.slug = 'plushies';

INSERT IGNORE INTO products (category_id, name, slug, description, price, discount_price, stock, sku, status, featured)
SELECT c.id, 'Sunflower Keychain Set', 'sunflower-keychain-set', 'Vibrant handmade crochet sunflower keychain set.', 499.00, 349.00, 25, 'HK-KC-003', 'active', TRUE
FROM categories c WHERE c.slug = 'keychains';

INSERT IGNORE INTO products (category_id, name, slug, description, price, discount_price, stock, sku, status, featured)
SELECT c.id, 'Luxury Gift Box', 'luxury-gift-box', 'Curated premium crochet gift box set.', 2499.00, NULL, 10, 'HK-GB-004', 'active', TRUE
FROM categories c WHERE c.slug = 'gift-boxes';

-- Development-only admin credentials
-- Email: admin@example.com
-- Password: development-only-password
INSERT IGNORE INTO admins (email, password_hash, first_name, last_name, role)
VALUES
  ('admin@example.com', '$2b$10$DOdptAvw1Y.BumwdOUwlhOELiN0IrGHdROYX4qyOnPXlWxgS761c6', 'Admin', 'User', 'admin');
