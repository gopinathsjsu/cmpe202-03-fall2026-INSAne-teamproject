const express = require("express");

const {
  startSupportConversation,
  getSupportConversations,
  getSupportMessages,
  sendSupportMessage,
  markSupportMessagesRead,
  updateSupportStatus
} = require("../controllers/supportController");

const {
  authenticate,
  authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// ==========================================
// HOST: START SUPPORT CONVERSATION
// ==========================================
// POST /api/support/conversations

router.post(
  "/conversations",
  authenticate,
  authorize("host"),
  startSupportConversation
);

// ==========================================
// HOST / ADMIN: VIEW SUPPORT INBOX
// ==========================================
// GET /api/support/conversations

router.get(
  "/conversations",
  authenticate,
  authorize("host", "admin"),
  getSupportConversations
);

// ==========================================
// HOST / ADMIN: READ MESSAGES
// ==========================================
// GET /api/support/conversations/:id/messages

router.get(
  "/conversations/:id/messages",
  authenticate,
  authorize("host", "admin"),
  getSupportMessages
);

// ==========================================
// HOST / ADMIN: SEND MESSAGE
// ==========================================
// POST /api/support/conversations/:id/messages

router.post(
  "/conversations/:id/messages",
  authenticate,
  authorize("host", "admin"),
  sendSupportMessage
);

// ==========================================
// HOST / ADMIN: MARK MESSAGES READ
// ==========================================
// PATCH /api/support/conversations/:id/read

router.patch(
  "/conversations/:id/read",
  authenticate,
  authorize("host", "admin"),
  markSupportMessagesRead
);

// ==========================================
// ADMIN: CLOSE OR REOPEN SUPPORT THREAD
// ==========================================
// PATCH /api/support/conversations/:id/status

router.patch(
  "/conversations/:id/status",
  authenticate,
  authorize("admin"),
  updateSupportStatus
);

module.exports = router;
