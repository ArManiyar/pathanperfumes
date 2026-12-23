-- Product reviews. Only a customer with a delivered order containing the perfume can write one, once per perfume.
-- New reviews wait for the owner ('pending') and show on the store only once 'approved'.
-- Deleting the account removes its reviews. Plain CREATE TABLE so it runs the same on MySQL 8 and MariaDB.
CREATE TABLE reviews (
  id         CHAR(36)      NOT NULL,
  product_id CHAR(36)      NOT NULL,
  user_id    CHAR(36)      NOT NULL,
  order_id   CHAR(36)      NOT NULL,
  rating     TINYINT       NOT NULL,
  body       VARCHAR(1000) NOT NULL DEFAULT '',
  status     VARCHAR(10)   NOT NULL DEFAULT 'pending',
  created_at DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY reviews_user_product_key (user_id, product_id),
  KEY reviews_product_idx (product_id, status, created_at),
  KEY reviews_status_idx (status, created_at),
  CONSTRAINT reviews_product_fk FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT reviews_user_fk    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
  CONSTRAINT reviews_order_fk   FOREIGN KEY (order_id)   REFERENCES orders (id)   ON DELETE CASCADE,
  CONSTRAINT reviews_rating_chk CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT reviews_status_chk CHECK (status IN ('pending', 'approved', 'hidden'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
