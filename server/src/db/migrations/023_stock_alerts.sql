-- "Email me when it is back": who is waiting for which sold-out size. Kept by perfume and size, not by variant, so replacing a perfume's
-- size list does not lose anyone. A row is deleted once its email is sent (services/stockAlerts.js).
CREATE TABLE stock_alerts (
  id         CHAR(36)     NOT NULL,
  product_id CHAR(36)     NOT NULL,
  size_ml    INT          NOT NULL,
  email      VARCHAR(254) NOT NULL,
  attempts   INT          NOT NULL DEFAULT 0,             -- times sending has failed
  claimed_at DATETIME(3)  NULL,                           -- being sent since
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY stock_alerts_once_key (product_id, size_ml, email),
  KEY stock_alerts_email_idx (email),
  CONSTRAINT stock_alerts_product_fk FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
