BEGIN;

-- ==========================================
-- FORGOT PASSWORD
-- A reset request is either emailed straight to
-- the user (when email is set up) or waits for
-- an admin to approve it. Only a SHA-256 hash of
-- each reset token is stored, never the token.
-- ==========================================

-- Sessions issued before this time are signed out.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS password_reset_requests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    -- pending:   waiting for an admin
    -- emailed:   link emailed to the user
    -- approved:  admin created a link
    -- used:      password was changed
    -- dismissed: admin declined
    -- expired:   replaced by a newer request or reset
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending', 'emailed', 'approved',
            'used', 'dismissed', 'expired'
        )),

    token_hash TEXT UNIQUE,
    expires_at TIMESTAMPTZ,

    requested_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    resolved_at TIMESTAMPTZ,

    resolved_by BIGINT
        REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_password_resets_status
    ON password_reset_requests (status, requested_at);

CREATE INDEX IF NOT EXISTS idx_password_resets_user
    ON password_reset_requests (user_id);

COMMIT;
