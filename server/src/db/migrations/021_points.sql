-- Loyalty points: one row for every change, so a balance is the sum of its rows and can always be explained. One point is worth ₹1.
-- kind: used (spent on an order), refunded (given back when that order was cancelled or returned), earned (the order was delivered),
-- reversed (taken back because a delivered order was returned). An order can have each of these once.
CREATE TABLE point_moves (
  id         CHAR(36)    NOT NULL,
  user_id    CHAR(36)    NOT NULL,
  order_id   CHAR(36)    NULL,
  kind       VARCHAR(10) NOT NULL,
  points     INT         NOT NULL,                        -- added (+) or taken away (-)
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY point_moves_once_key (order_id, kind),
  KEY point_moves_user_idx (user_id, created_at),
  CONSTRAINT point_moves_user_fk  FOREIGN KEY (user_id)  REFERENCES users (id)  ON DELETE CASCADE,
  CONSTRAINT point_moves_order_fk FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT point_moves_kind_chk CHECK (kind IN ('used','refunded','earned','reversed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
