-- Orders, order lines and a status history. Prices and names are copied onto each line at purchase time.
CREATE TABLE orders (
  id             CHAR(36)      NOT NULL,
  order_no       VARCHAR(20)   NOT NULL,
  user_id        CHAR(36)      NULL,                      -- kept NULL if the customer deletes their account
  customer_name  VARCHAR(120)  NOT NULL,
  customer_phone VARCHAR(30)   NOT NULL,
  customer_email VARCHAR(254)  NULL,
  ship_line1     VARCHAR(300)  NOT NULL,
  ship_city      VARCHAR(100)  NOT NULL,
  ship_state     VARCHAR(100)  NOT NULL,
  ship_pincode   VARCHAR(10)   NOT NULL,
  status         VARCHAR(12)   NOT NULL DEFAULT 'pending',
  payment_method VARCHAR(10)   NOT NULL DEFAULT 'cod',
  payment_status VARCHAR(10)   NOT NULL DEFAULT 'unpaid',
  subtotal       DECIMAL(10,2) NOT NULL,
  shipping_fee   DECIMAL(10,2) NOT NULL DEFAULT 0,
  total          DECIMAL(10,2) NOT NULL,
  courier        VARCHAR(80)   NULL,
  tracking_no    VARCHAR(80)   NULL,
  created_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY orders_order_no_key (order_no),
  KEY orders_status_idx (status, created_at),
  CONSTRAINT orders_user_fk   FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT orders_status_chk CHECK (status IN ('pending','confirmed','packed','shipped','delivered','cancelled','returned')),
  CONSTRAINT orders_pay_m_chk  CHECK (payment_method IN ('cod','online')),
  CONSTRAINT orders_pay_s_chk  CHECK (payment_status IN ('unpaid','paid','refunded'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id           CHAR(36)      NOT NULL,
  order_id     CHAR(36)      NOT NULL,
  variant_id   CHAR(36)      NULL,                        -- NULL if the variant is later deleted
  product_name VARCHAR(160)  NOT NULL,
  size_ml      INT           NOT NULL,
  sku          VARCHAR(64)   NOT NULL,
  unit_price   DECIMAL(10,2) NOT NULL,
  qty          INT           NOT NULL,
  PRIMARY KEY (id),
  KEY order_items_order_idx (order_id),
  CONSTRAINT order_items_order_fk   FOREIGN KEY (order_id)   REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT order_items_variant_fk FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE SET NULL,
  CONSTRAINT order_items_qty_chk    CHECK (qty > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_events (
  id          CHAR(36)     NOT NULL,
  order_id    CHAR(36)     NOT NULL,
  from_status VARCHAR(12)  NULL,
  to_status   VARCHAR(12)  NOT NULL,
  note        VARCHAR(500) NULL,
  admin_id    CHAR(36)     NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY order_events_order_idx (order_id, created_at),
  CONSTRAINT order_events_order_fk FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT order_events_admin_fk FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
