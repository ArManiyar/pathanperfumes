-- Slides of the homepage hero carousel, managed from the admin panel.
-- kind is only a label for the admin ("offer", "premium" or "custom"); the storefront treats every slide the same way.
-- A slide can point at a perfume. If that perfume is deleted the slide stays, just without the link.

CREATE TABLE hero_slides (
  id         CHAR(36)     NOT NULL,
  kind       VARCHAR(12)  NOT NULL DEFAULT 'custom',
  eyebrow    VARCHAR(60)  NOT NULL DEFAULT '',
  title      VARCHAR(120) NOT NULL,
  subtitle   VARCHAR(200) NOT NULL DEFAULT '',
  badge      VARCHAR(40)  NOT NULL DEFAULT '',
  image      VARCHAR(1000) NOT NULL DEFAULT '',
  product_id CHAR(36)     NULL,
  cta_label  VARCHAR(40)  NOT NULL DEFAULT '',
  cta_link   VARCHAR(300) NOT NULL DEFAULT '',
  starts_at  DATETIME(3)  NULL,
  ends_at    DATETIME(3)  NULL,
  is_active  TINYINT(1)   NOT NULL DEFAULT 1,
  sort_order INT          NOT NULL DEFAULT 0,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY hero_slides_order_idx (sort_order),
  CONSTRAINT hero_slides_kind_chk CHECK (kind IN ('offer', 'premium', 'custom')),
  CONSTRAINT hero_slides_title_chk CHECK (CHAR_LENGTH(TRIM(title)) > 0),
  CONSTRAINT hero_slides_product_fk FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
