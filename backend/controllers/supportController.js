const { pool } = require("../config/db");

// ==========================================
// HELPERS
// ==========================================
function validId(value) {
  if (
    typeof value !== "string" &&
    typeof value !== "number"
  ) {
    return false;
  }

  const text = String(value);

  return (
    /^[1-9]\d*$/.test(text) &&
    BigInt(text) <= 9223372036854775807n
  );
}

function canAccess(conversation, user) {
  if (user.role === "admin") {
    return true;
  }

  return (
    user.role === "host" &&
    String(conversation.host_id) === String(user.id)
  );
}

async function findConversation(id) {
  const result = await pool.query(
    `SELECT *
     FROM support_conversations
     WHERE id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

// ==========================================
// POST /api/support/conversations
// HOST: START SUPPORT CONVERSATION
// ==========================================
async function startSupportConversation(req, res) {
  try {
    const { subject } = req.body || {};

    if (
      typeof subject !== "string" ||
      subject.trim().length < 1 ||
      subject.trim().length > 255
    ) {
      return res.status(400).json({
        message: "Subject must contain 1 to 255 characters"
      });
    }

    const cleanSubject = subject.trim();

    const result = await pool.query(
      `INSERT INTO support_conversations
         (host_id, subject)
       VALUES ($1, $2)
       ON CONFLICT (host_id)
       DO NOTHING
       RETURNING *`,
      [req.user.id, cleanSubject]
    );

    let conversation = result.rows[0];

    if (!conversation) {
      const existing = await pool.query(
        `SELECT *
         FROM support_conversations
         WHERE host_id = $1`,
        [req.user.id]
      );

      conversation = existing.rows[0];
    }

    if (!conversation) {
      return res.status(500).json({
        message: "Unable to open support conversation"
      });
    }

    return res.status(
      result.rows.length ? 201 : 200
    ).json({
      message: result.rows.length
        ? "Support conversation created"
        : "Support conversation already exists",
      conversation
    });

  } catch (error) {
    console.error("Start support error:", error);

    return res.status(500).json({
      message: "Failed to start support conversation"
    });
  }
}

// ==========================================
// GET /api/support/conversations
// HOST: OWN INBOX
// ADMIN: ALL HOST CONVERSATIONS
// ==========================================
async function getSupportConversations(req, res) {
  try {
    const isAdmin = req.user.role === "admin";

    const result = await pool.query(
      `SELECT
         c.id,
         c.host_id,
         c.subject,
         c.status,
         c.created_at,
         c.updated_at,

         u.name AS host_name,
         u.email AS host_email,

         last_msg.message_text AS last_message,
         last_msg.created_at AS last_message_at,

         (
           SELECT COUNT(*)::int
           FROM support_messages unread
           JOIN users sender
             ON sender.id = unread.sender_id
           WHERE unread.conversation_id = c.id
             AND unread.read_at IS NULL
             AND (
               ($1::boolean AND sender.role = 'host')
               OR
               (NOT $1::boolean AND sender.role = 'admin')
             )
         ) AS unread_count

       FROM support_conversations c

       JOIN users u ON u.id = c.host_id

       LEFT JOIN LATERAL (
         SELECT message_text, created_at
         FROM support_messages
         WHERE conversation_id = c.id
         ORDER BY created_at DESC, id DESC
         LIMIT 1
       ) last_msg ON TRUE

       WHERE ($1::boolean OR c.host_id = $2)

       ORDER BY c.updated_at DESC, c.id DESC`,
      [isAdmin, req.user.id]
    );

    return res.status(200).json({
      conversations: result.rows
    });

  } catch (error) {
    console.error("Get support inbox error:", error);

    return res.status(500).json({
      message: "Failed to retrieve support conversations"
    });
  }
}

// ==========================================
// GET /api/support/conversations/:id/messages
// HOST/ADMIN: READ MESSAGE HISTORY
// ==========================================
async function getSupportMessages(req, res) {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID"
      });
    }

    const conversation = await findConversation(id);

    if (!conversation) {
      return res.status(404).json({
        message: "Support conversation not found"
      });
    }

    if (!canAccess(conversation, req.user)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM (
         SELECT
           m.id,
           m.conversation_id,
           m.sender_id,
           u.name AS sender_name,
           u.role AS sender_role,
           m.message_text,
           m.is_automated,
           m.created_at,
           m.read_at

         FROM support_messages m

         JOIN users u
           ON u.id = m.sender_id

         WHERE m.conversation_id = $1

         ORDER BY m.created_at DESC, m.id DESC
         LIMIT 100
       ) recent

       ORDER BY created_at ASC, id ASC`,
      [id]
    );

    return res.status(200).json({
      conversation,
      messages: result.rows
    });

  } catch (error) {
    console.error("Get support messages error:", error);

    return res.status(500).json({
      message: "Failed to retrieve support messages"
    });
  }
}

// ==========================================
// POST /api/support/conversations/:id/messages
// HOST/ADMIN: SEND SUPPORT MESSAGE
// ==========================================
async function sendSupportMessage(req, res) {
  const { id } = req.params;
  const { messageText } = req.body || {};

  if (!validId(id)) {
    return res.status(400).json({
      message: "Invalid conversation ID"
    });
  }

  if (
    typeof messageText !== "string" ||
    messageText.trim().length < 1 ||
    messageText.trim().length > 2000
  ) {
    return res.status(400).json({
      message: "Message must contain 1 to 2000 characters"
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const found = await client.query(
      `SELECT *
       FROM support_conversations
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    const conversation = found.rows[0];

    if (!conversation) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Support conversation not found"
      });
    }

    if (!canAccess(conversation, req.user)) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "Access denied"
      });
    }

    if (conversation.status !== "open") {
      await client.query("ROLLBACK");

      return res.status(409).json({
        message: "This support conversation is closed"
      });
    }

    const result = await client.query(
      `INSERT INTO support_messages
         (conversation_id, sender_id, message_text)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [
        id,
        req.user.id,
        messageText.trim()
      ]
    );

    await client.query(
      `UPDATE support_conversations
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [id]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Support message sent",
      data: result.rows[0]
    });

  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("Send support message error:", error);

    return res.status(500).json({
      message: "Failed to send support message"
    });

  } finally {
    if (client) {
      client.release();
    }
  }
}

// ==========================================
// PATCH /api/support/conversations/:id/read
// HOST/ADMIN: MARK RECEIVED MESSAGES READ
// ==========================================
async function markSupportMessagesRead(req, res) {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID"
      });
    }

    const conversation = await findConversation(id);

    if (!conversation) {
      return res.status(404).json({
        message: "Support conversation not found"
      });
    }

    if (!canAccess(conversation, req.user)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    const senderRole =
      req.user.role === "admin" ? "host" : "admin";

    const result = await pool.query(
      `UPDATE support_messages m
       SET read_at = CURRENT_TIMESTAMP
       FROM users u
       WHERE m.sender_id = u.id
         AND m.conversation_id = $1
         AND u.role = $2
         AND m.read_at IS NULL`,
      [id, senderRole]
    );

    return res.status(200).json({
      message: "Support messages marked as read",
      updatedCount: result.rowCount
    });

  } catch (error) {
    console.error("Mark support messages read error:", error);

    return res.status(500).json({
      message: "Failed to update support messages"
    });
  }
}

// ==========================================
// PATCH /api/support/conversations/:id/status
// ADMIN: CLOSE OR REOPEN CONVERSATION
// ==========================================
async function updateSupportStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!validId(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID"
      });
    }

    if (!["open", "closed"].includes(status)) {
      return res.status(400).json({
        message: "Status must be open or closed"
      });
    }

    const result = await pool.query(
      `UPDATE support_conversations
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Support conversation not found"
      });
    }

    return res.status(200).json({
      message: "Support conversation updated",
      conversation: result.rows[0]
    });

  } catch (error) {
    console.error("Update support status error:", error);

    return res.status(500).json({
      message: "Failed to update support conversation"
    });
  }
}

module.exports = {
  startSupportConversation,
  getSupportConversations,
  getSupportMessages,
  sendSupportMessage,
  markSupportMessagesRead,
  updateSupportStatus
};


