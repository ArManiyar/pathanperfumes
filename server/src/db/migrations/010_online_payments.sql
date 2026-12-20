-- Online payments (Razorpay). An online order waits in 'awaiting' (stock held) until the payment is confirmed,
-- then moves to 'pending' like a cash-on-delivery order. Unpaid ones are cancelled after a timeout.
-- DROP CONSTRAINT works on MySQL 8.0.19+ and MariaDB.
ALTER TABLE orders DROP CONSTRAINT orders_status_chk;
ALTER TABLE orders
  ADD CONSTRAINT orders_status_chk CHECK (status IN ('awaiting','pending','confirmed','packed','shipped','delivered','cancelled','returned')),
  ADD COLUMN razorpay_order_id   VARCHAR(40) NULL AFTER payment_status,
  ADD COLUMN razorpay_payment_id VARCHAR(40) NULL AFTER razorpay_order_id,
  ADD COLUMN paid_at             DATETIME(3) NULL AFTER razorpay_payment_id,
  ADD UNIQUE KEY orders_rzp_order_key (razorpay_order_id);
