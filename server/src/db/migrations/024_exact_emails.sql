-- An email address belongs to exactly one person, so it is compared letter for letter. The old collation (utf8mb4_unicode_ci) took
-- accented letters for plain ones: name@gmáil.com, another person's address, found the account of name@gmail.com.
-- The API already saves and looks up emails in lowercase; the first line does the same for any saved another way.
UPDATE users SET email = LOWER(email) WHERE email IS NOT NULL;

ALTER TABLE users MODIFY email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL;
