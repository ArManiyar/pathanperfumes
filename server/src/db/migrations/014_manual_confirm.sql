-- Orders confirm themselves once placed (cash on delivery) or paid (online), unless they hold a perfume
-- the owner has marked to confirm by hand. 1 = the admin confirms orders containing this perfume.
ALTER TABLE products ADD COLUMN manual_confirm TINYINT(1) NOT NULL DEFAULT 0;
