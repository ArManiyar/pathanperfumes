-- Account verification: sign up with a verified email OR a verified mobile number.
--
--  * email becomes optional (a mobile-only account has no email); phone becomes unique.
--  * email_verified_at / phone_verified_at record which contact was proven with an OTP.
--  * Accounts that already exist (e.g. the seeded admin) are treated as verified.
--  * If this fails on users_phone_key, two old accounts share a phone number: fix or clear
--    the duplicates, then run `npm run migrate` again.

ALTER TABLE users
  MODIFY email VARCHAR(254) NULL,
  ADD COLUMN email_verified_at DATETIME(3) NULL AFTER email,
  ADD COLUMN phone_verified_at DATETIME(3) NULL AFTER phone,
  ADD UNIQUE KEY users_phone_key (phone);

UPDATE users SET email_verified_at = created_at WHERE email IS NOT NULL;

ALTER TABLE users
  ADD CONSTRAINT users_contact_chk CHECK (email IS NOT NULL OR phone IS NOT NULL);

-- One-time codes. Only a keyed hash of the code is stored, never the code itself.
CREATE TABLE otp_codes (
  id          CHAR(36)     NOT NULL,
  user_id     CHAR(36)     NOT NULL,
  purpose     VARCHAR(20)  NOT NULL,                 -- 'register' | 'delete'
  channel     VARCHAR(10)  NOT NULL,                 -- 'email' | 'sms'
  destination VARCHAR(254) NOT NULL,                 -- where the code was sent
  code_hash   CHAR(64)     NOT NULL,
  attempts    INT          NOT NULL DEFAULT 0,       -- wrong guesses so far
  expires_at  DATETIME(3)  NOT NULL,
  consumed_at DATETIME(3)  NULL,                     -- set when used or replaced by a newer code
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY otp_codes_user_purpose_idx (user_id, purpose, created_at),
  CONSTRAINT otp_codes_user_fk    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT otp_codes_purpose_chk CHECK (purpose IN ('register', 'delete')),
  CONSTRAINT otp_codes_channel_chk CHECK (channel IN ('email', 'sms'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
