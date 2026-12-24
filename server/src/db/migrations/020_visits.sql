-- How far each visit to the store got, for Admin > Visitors. One row per visit: a random number that lives in the browser tab,
-- with nothing about who the visitor is. step: 0 came in, 1 looked at a perfume, 2 bag, 3 checkout, 4 signed in, 5 pressed order, 6 ordered.
CREATE TABLE visits (
  id         CHAR(36)    NOT NULL,
  step       TINYINT     NOT NULL DEFAULT 0,
  source     VARCHAR(40) NOT NULL DEFAULT 'direct',
  device     VARCHAR(10) NOT NULL DEFAULT 'phone',
  on_perfume TINYINT     NOT NULL DEFAULT 0,
  started_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  KEY visits_started_idx (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The perfumes looked at in a visit, and whether each went into the bag.
CREATE TABLE visit_perfumes (
  visit_id   CHAR(36) NOT NULL,
  product_id CHAR(36) NOT NULL,
  added      TINYINT  NOT NULL DEFAULT 0,
  PRIMARY KEY (visit_id, product_id),
  KEY visit_perfumes_product_idx (product_id),
  CONSTRAINT visit_perfumes_visit_fk   FOREIGN KEY (visit_id)   REFERENCES visits (id)   ON DELETE CASCADE,
  CONSTRAINT visit_perfumes_product_fk FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
