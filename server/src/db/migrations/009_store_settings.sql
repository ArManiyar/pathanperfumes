-- How the storefront looks and moves, set from the admin panel's "Store design" tab.
-- One row (id = 1) holding a JSON document; the server fills in defaults for anything missing.

CREATE TABLE store_settings (
  id         TINYINT     NOT NULL,
  data       JSON        NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT store_settings_one_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
