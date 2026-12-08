-- Store sections (groups of perfumes on the homepage) and uploaded photos.

CREATE TABLE sections (
  id         CHAR(36)     NOT NULL,
  slug       VARCHAR(100) NOT NULL,
  name       VARCHAR(80)  NOT NULL,
  sort_order INT          NOT NULL DEFAULT 0,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY sections_slug_key (slug),
  UNIQUE KEY sections_name_key (name),   -- case-insensitive, so "Men" and "men" count as the same name
  CONSTRAINT sections_name_chk CHECK (CHAR_LENGTH(TRIM(name)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A perfume belongs to at most one section. Deleting a section keeps its perfumes (they become unassigned).
ALTER TABLE products
  ADD COLUMN section_id CHAR(36) NULL AFTER category,
  ADD KEY products_section_idx (section_id),
  ADD CONSTRAINT products_section_fk FOREIGN KEY (section_id) REFERENCES sections (id) ON DELETE SET NULL;

-- The homepage already had one list called "Best Sellers": keep it, and put every existing perfume in it.
INSERT INTO sections (id, slug, name, sort_order) VALUES (UUID(), 'best-sellers', 'Best Sellers', 0);
UPDATE products SET section_id = (SELECT id FROM sections WHERE slug = 'best-sellers') WHERE section_id IS NULL;

-- Photos uploaded from the admin panel. Stored in the database so they survive redeploys on any host.
CREATE TABLE media (
  id         CHAR(36)     NOT NULL,
  filename   VARCHAR(200) NOT NULL DEFAULT '',
  mime       VARCHAR(40)  NOT NULL,
  size_bytes INT          NOT NULL,
  data       MEDIUMBLOB   NOT NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY media_created_idx (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
