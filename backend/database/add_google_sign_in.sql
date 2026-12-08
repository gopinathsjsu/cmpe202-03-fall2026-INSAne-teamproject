BEGIN;

-- ==========================================
-- SIGN IN WITH GOOGLE
-- google_sub is Google's permanent ID for the
-- account. Accounts created with Google have no
-- password until the user sets one (for example
-- with Forgot password).
-- ==========================================

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE;

ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL;

COMMIT;
