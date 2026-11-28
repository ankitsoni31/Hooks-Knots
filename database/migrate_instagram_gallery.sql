-- Instagram Gallery Table Migration (idempotent)
-- Creates instagram_posts table and seeds initial posts if empty

USE hooks_knots;

CREATE TABLE IF NOT EXISTS instagram_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  image_url VARCHAR(1024) NOT NULL,
  caption VARCHAR(255) NULL,
  post_url VARCHAR(512) NULL,
  likes INT NOT NULL DEFAULT 0,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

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
