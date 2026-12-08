-- Discount coupons, plus the coupon used and discount given on each order.
CREATE TABLE coupons (
  id           CHAR(36)      NOT NULL,
  code         VARCHAR(20)   NOT NULL,
  description  VARCHAR(200)  NOT NULL DEFAULT '',
  type         VARCHAR(8)    NOT NULL,                 -- 'percent' | 'flat'
  value        DECIMAL(10,2) NOT NULL,                 -- percent (1-100) or rupees off
  max_discount DECIMAL(10,2) NULL,                     -- cap for percent coupons
  min_order    DECIMAL(10,2) NOT NULL DEFAULT 0,
  usage_limit  INT           NULL,                     -- NULL = unlimited
  used_count   INT           NOT NULL DEFAULT 0,
  starts_at    DATETIME(3)   NULL,
  expires_at   DATETIME(3)   NULL,
  is_active    TINYINT(1)    NOT NULL DEFAULT 1,
  created_at   DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY coupons_code_key (code),
  CONSTRAINT coupons_type_chk  CHECK (type IN ('percent', 'flat')),
  CONSTRAINT coupons_value_chk CHECK (value > 0 AND (type = 'flat' OR value <= 100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE orders
  ADD COLUMN coupon_code VARCHAR(20)   NULL AFTER shipping_fee,
  ADD COLUMN discount    DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER coupon_code;
