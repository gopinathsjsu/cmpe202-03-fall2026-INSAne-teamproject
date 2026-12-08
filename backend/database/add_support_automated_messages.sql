BEGIN;

-- ==========================================
-- AUTOMATIC SUPPORT MESSAGES
-- Listing submitted / approved notices posted in
-- the host-admin chat by the app, not typed by a
-- person. Shown with an "Automatic" label.
-- ==========================================

ALTER TABLE support_messages
    ADD COLUMN IF NOT EXISTS is_automated BOOLEAN NOT NULL DEFAULT FALSE;

COMMIT;
