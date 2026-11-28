-- Category Image Support Migration (idempotent)
-- Adds: categories.image_url and seeds default images for existing categories if missing

USE hooks_knots;

SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'categories'
    AND COLUMN_NAME = 'image_url'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE categories ADD COLUMN image_url VARCHAR(1024) NULL AFTER description',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Backfill default category images only when image_url is currently NULL
UPDATE categories SET image_url = '/uploads/categories/product-rose-bouquet.png' WHERE slug = 'bouquets' AND image_url IS NULL;
UPDATE categories SET image_url = '/uploads/categories/single-stem-crochet-tulip.jpg' WHERE slug = 'flowers' AND image_url IS NULL;
UPDATE categories SET image_url = '/uploads/categories/product-plushie.png' WHERE slug = 'plushies' AND image_url IS NULL;
UPDATE categories SET image_url = '/uploads/categories/product-keychain.png' WHERE slug = 'keychains' AND image_url IS NULL;
UPDATE categories SET image_url = '/uploads/categories/boho-crochet-tote-charm.jpg' WHERE slug = 'accessories' AND image_url IS NULL;
UPDATE categories SET image_url = '/uploads/categories/luxury-gift-box.jpg' WHERE slug = 'gift-boxes' AND image_url IS NULL;
