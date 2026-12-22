-- Email addresses collected by the "Stay in touch" form on the homepage.

CREATE TABLE newsletter_subscribers (
  id         CHAR(36)     NOT NULL,
  email      VARCHAR(254) NOT NULL,
  created_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY newsletter_subscribers_email_key (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
