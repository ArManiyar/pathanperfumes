-- Checkout extras from the storefront redesign: express delivery and gift wrapping on an order,
-- and perfumes a signed-in customer saved for later. Prices for both extras live in store_settings.
-- Plain ADD COLUMN / CREATE TABLE so it runs the same on MySQL 8 and MariaDB.
ALTER TABLE orders
  ADD COLUMN delivery_speed VARCHAR(10)   NOT NULL DEFAULT 'standard' AFTER shipping_fee,
  ADD COLUMN gift_wrap      TINYINT(1)    NOT NULL DEFAULT 0 AFTER delivery_speed,
  ADD COLUMN gift_fee       DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER gift_wrap,
  ADD COLUMN gift_note      VARCHAR(200)  NULL AFTER gift_fee,
  ADD CONSTRAINT orders_speed_chk CHECK (delivery_speed IN ('standard','express'));

CREATE TABLE saved_products (
  user_id    CHAR(36)    NOT NULL,
  product_id CHAR(36)    NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, product_id),
  KEY saved_products_product_idx (product_id),
  CONSTRAINT saved_products_user_fk    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
  CONSTRAINT saved_products_product_fk FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
