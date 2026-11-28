-- Phase 7 Storefront Features Migration (idempotent)
-- Adds: order_items.customizations, product_reviews, stock_alerts, bulk_inquiries

USE hooks_knots;

-- 1. Add customizations column to order_items safely if missing
SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'order_items'
    AND COLUMN_NAME = 'customizations'
);
SET @sql_stmt := IF(
  @col_exists = 0,
  'ALTER TABLE order_items ADD COLUMN customizations TEXT NULL AFTER total_price',
  'SELECT 1'
);
PREPARE stmt FROM @sql_stmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Customer reviews & photo testimonials
CREATE TABLE IF NOT EXISTS product_reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  customer_id INT NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  reviewer_email VARCHAR(255) NOT NULL,
  reviewer_location VARCHAR(120) NULL,
  rating TINYINT NOT NULL,
  title VARCHAR(180) NULL,
  comment TEXT NOT NULL,
  photo_path VARCHAR(1024) NULL,
  is_verified_buyer BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_product_reviews_product_status (product_id, status),
  INDEX idx_product_reviews_status (status)
);

-- 3. Back-in-stock alerts / waitlist
CREATE TABLE IF NOT EXISTS stock_alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  email VARCHAR(255) NOT NULL,
  customer_name VARCHAR(120) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  notified_at TIMESTAMP NULL,
  UNIQUE KEY uq_stock_alert_product_email (product_id, email),
  FOREIGN KEY (product_id) REFERENCES products(id) ON UPDATE CASCADE ON DELETE CASCADE,
  INDEX idx_stock_alerts_status (product_id, status)
);

-- 4. Custom & bulk order inquiries
CREATE TABLE IF NOT EXISTS bulk_inquiries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  occasion VARCHAR(150) NULL,
  product_interest VARCHAR(255) NULL,
  estimated_quantity INT NOT NULL DEFAULT 10,
  budget_range VARCHAR(100) NULL,
  needed_by_date VARCHAR(50) NULL,
  notes TEXT NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'NEW',
  admin_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_bulk_inquiries_status (status)
);
