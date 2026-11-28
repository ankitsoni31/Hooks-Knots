-- Hooks-Knots initial seed data

USE hooks_knots;

INSERT IGNORE INTO categories (name, slug, description, image_url, status)
VALUES
  ('Bouquets', 'bouquets', 'Everlasting handmade crochet floral arrangements', '/uploads/categories/product-rose-bouquet.png', 'active'),
  ('Flowers', 'flowers', 'Individual stem crochet flowers crafted with love', '/uploads/categories/single-stem-crochet-tulip.jpg', 'active'),
  ('Plushies', 'plushies', 'Adorable soft stuffed crochet companions', '/uploads/categories/product-plushie.png', 'active'),
  ('Keychains', 'keychains', 'Cute everyday handmade crochet keychains', '/uploads/categories/product-keychain.png', 'active'),
  ('Accessories', 'accessories', 'Handmade crochet fashion accessories & charms', '/uploads/categories/boho-crochet-tote-charm.jpg', 'active'),
  ('Gift Boxes', 'gift-boxes', 'Curated premium crochet gift sets', '/uploads/categories/luxury-gift-box.jpg', 'active');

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

-- Default Instagram Gallery posts (seeded only if table is empty)
INSERT INTO instagram_posts (image_url, caption, post_url, likes, display_order, is_active)
SELECT * FROM (
  SELECT '/uploads/instagram/gallery-rose-bouquet.jpg' AS image_url, 'Heart-shaped pink-wrapped rose crochet bouquet' AS caption, 'https://instagram.com/hooksxknots' AS post_url, 234 AS likes, 1 AS display_order, TRUE AS is_active
  UNION ALL SELECT '/uploads/instagram/gallery-bear-plushie.jpg', 'Cozy handmade bear crochet plushie', 'https://instagram.com/hooksxknots', 312, 2, TRUE
  UNION ALL SELECT '/uploads/instagram/gallery-sunflower-keychains.jpg', 'Sunflower, evil-eye & daisy crochet keychains', 'https://instagram.com/hooksxknots', 189, 3, TRUE
  UNION ALL SELECT '/uploads/instagram/gallery-gift-basket.jpg', 'Sunshine crochet gift hamper basket', 'https://instagram.com/hooksxknots', 278, 4, TRUE
  UNION ALL SELECT '/uploads/instagram/gallery-sunflower-bouquet.webp', 'Lavender-wrapped 5-sunflower crochet bouquet', 'https://instagram.com/hooksxknots', 245, 5, TRUE
  UNION ALL SELECT '/uploads/instagram/gallery-mini-bouquet.jpg', 'Mini sunflower, daisy & rose bouquet', 'https://instagram.com/hooksxknots', 167, 6, TRUE
) AS seed_posts
WHERE NOT EXISTS (SELECT 1 FROM instagram_posts LIMIT 1);
