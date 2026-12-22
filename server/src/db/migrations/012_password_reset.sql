-- Forgot password: one-time codes may now be sent to reset a password.
-- DROP CONSTRAINT (not DROP CHECK) works on MySQL 8.0.19+ and MariaDB.
ALTER TABLE otp_codes DROP CONSTRAINT otp_codes_purpose_chk;
ALTER TABLE otp_codes
  ADD CONSTRAINT otp_codes_purpose_chk CHECK (purpose IN ('register', 'delete', 'reset'));