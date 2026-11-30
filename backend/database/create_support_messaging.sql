-- ==========================================
-- INSANE STAYS
-- HOST-ADMIN MESSAGING
-- ==========================================

BEGIN;

-- one support conversation per host
CREATE TABLE IF NOT EXISTS support_conversations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    host_id BIGINT NOT NULL
        REFERENCES users(id),

    subject VARCHAR(255) NOT NULL,

    status VARCHAR(20) NOT NULL
        DEFAULT 'open'
        CHECK (status IN ('open', 'closed')),

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT unique_host_support_conversation
        UNIQUE (host_id),

    CONSTRAINT support_subject_not_empty
        CHECK (char_length(btrim(subject)) > 0)
);

-- messages exchanged between hosts and admins
CREATE TABLE IF NOT EXISTS support_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    conversation_id BIGINT NOT NULL
        REFERENCES support_conversations(id),

    sender_id BIGINT NOT NULL
        REFERENCES users(id),

    message_text TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    read_at TIMESTAMPTZ,

    CONSTRAINT support_message_length
        CHECK (
            char_length(btrim(message_text))
            BETWEEN 1 AND 2000
        )
);

-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX IF NOT EXISTS idx_support_host
    ON support_conversations(host_id);

CREATE INDEX IF NOT EXISTS idx_support_status
    ON support_conversations(status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_messages_conversation
    ON support_messages(conversation_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_support_messages_unread
    ON support_messages(conversation_id, read_at)
    WHERE read_at IS NULL;

COMMIT;