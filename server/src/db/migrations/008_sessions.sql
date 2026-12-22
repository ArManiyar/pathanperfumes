-- One row per signed-in browser. Deleting the row signs that browser out.
-- Only hashes of the refresh token are stored, never the token itself.

CREATE TABLE sessions (
  id            CHAR(36)    NOT NULL,
  user_id       CHAR(36)    NOT NULL,
  token_hash    CHAR(64)    NOT NULL,       -- the refresh token that is valid now
  previous_hash CHAR(64)    NULL,           -- the one it replaced (briefly still accepted, see sessionService)
  rotated_at    DATETIME(3) NULL,
  expires_at    DATETIME(3) NOT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY sessions_user_idx (user_id),
  KEY sessions_expires_idx (expires_at),
  CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
