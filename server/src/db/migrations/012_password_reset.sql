-- Forgot password: one-time codes may now be sent to reset a password.
ALTER TABLE otp_codes
  DROP CHECK otp_codes_purpose_chk,
  ADD CONSTRAINT otp_codes_purpose_chk CHECK (purpose IN ('register', 'delete', 'reset'));
