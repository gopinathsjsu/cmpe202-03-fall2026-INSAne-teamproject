// ==========================================
// LISTING NOTIFICATIONS
// - Host submits or resubmits a listing:
//     automatic message in the host's support chat
//     (admins see it in the Support inbox) + email
//     to every admin.
// - Admin approves a listing:
//     automatic message to the host in the same chat
//     + email to the host.
//
// Notifications never throw: a failed email or chat
// message must not undo an approval or submission.
// Emails are sent only when Amazon SES is set up
// (see emailService.js).
// ==========================================

const CHAT_SUBJECT = "Listing updates";

// Required at call time so tests can swap the database.
function db() {
  return require("../config/db").pool;
}

function email() {
  return require("./emailService");
}

// "PT" -> "Portugal"
function countryName(code) {
  if (!code || String(code).length !== 2) return code || "";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(String(code).toUpperCase()) || code;
  } catch {
    return code;
  }
}

function placeOf(property) {
  const usa = !property.country || property.country === "US";
  return [property.city, usa ? property.state : countryName(property.country)]
    .filter(Boolean)
    .join(", ");
}

function describe(property) {
  const place = placeOf(property);
  return `"${property.title}"${place ? ` in ${place}` : ""}`;
}

// Posts a message in the host's support conversation,
// creating (or reopening) the conversation if needed.
async function postSupportMessage({ hostId, senderId, text }) {
  const pool = db();

  const conversation = await pool.query(
    `INSERT INTO support_conversations (host_id, subject)
     VALUES ($1, $2)
     ON CONFLICT (host_id)
     DO UPDATE SET status = 'open', updated_at = CURRENT_TIMESTAMP
     RETURNING id`,
    [hostId, CHAT_SUBJECT]
  );

  const conversationId = conversation.rows[0].id;

  await pool.query(
    `INSERT INTO support_messages
       (conversation_id, sender_id, message_text, is_automated)
     VALUES ($1, $2, $3, TRUE)`,
    [conversationId, senderId, text.slice(0, 2000)]
  );

  return conversationId;
}

async function sendEmails(messages) {
  const service = email();

  if (!service.isEmailConfigured()) return 0;

  let sent = 0;

  for (const message of messages) {
    try {
      await service.sendNotificationEmail(message);
      sent += 1;
    } catch (error) {
      console.error(`Notification email to ${message.to} failed:`, error.message);
    }
  }

  return sent;
}

// ==========================================
// HOST SUBMITTED A LISTING FOR APPROVAL
// ==========================================
async function notifyListingSubmitted(property, { resubmitted = false } = {}) {
  const outcome = { chat: false, emailed: 0 };

  try {
    const pool = db();

    const hostResult = await pool.query(
      "SELECT id, name, email FROM users WHERE id = $1",
      [property.host_id]
    );
    const host = hostResult.rows[0];
    if (!host) return outcome;

    const what = describe(property);
    const text = resubmitted
      ? `Listing updated and sent for review again: ${what}. Please review it in Dashboard → Approvals.`
      : `New listing submitted for approval: ${what}. Please review it in Dashboard → Approvals.`;

    try {
      await postSupportMessage({ hostId: host.id, senderId: host.id, text });
      outcome.chat = true;
    } catch (error) {
      console.error("Listing submitted chat message failed:", error.message);
    }

    const admins = await pool.query(
      "SELECT name, email FROM users WHERE role = 'admin' ORDER BY id"
    );

    outcome.emailed = await sendEmails(
      admins.rows.map((admin) => ({
        to: admin.email,
        name: admin.name,
        subject: resubmitted
          ? `Listing updated for review: ${property.title}`
          : `New listing to review: ${property.title}`,
        heading: resubmitted ? "A listing was updated" : "New listing to review",
        lines: [
          `${host.name} (${host.email}) ${resubmitted ? "updated" : "submitted"} ${what}.`,
          "It's waiting for your approval before guests can see it.",
        ],
        buttonLabel: "Review listings",
        buttonPath: "/admin",
      }))
    );
  } catch (error) {
    console.error("Listing submitted notification failed:", error.message);
  }

  return outcome;
}

// ==========================================
// ADMIN APPROVED A LISTING
// ==========================================
async function notifyListingApproved(property, adminId) {
  const outcome = { chat: false, emailed: 0 };

  try {
    const pool = db();

    const hostResult = await pool.query(
      "SELECT id, name, email FROM users WHERE id = $1",
      [property.host_id]
    );
    const host = hostResult.rows[0];
    if (!host) return outcome;

    const what = describe(property);

    try {
      await postSupportMessage({
        hostId: host.id,
        senderId: adminId,
        text: `Good news! Your listing ${what} has been approved and is now live. Guests can find and book it.`,
      });
      outcome.chat = true;
    } catch (error) {
      console.error("Listing approved chat message failed:", error.message);
    }

    outcome.emailed = await sendEmails([
      {
        to: host.email,
        name: host.name,
        subject: `Your listing is live: ${property.title}`,
        heading: "Your listing was approved",
        lines: [
          `Good news! ${what} has been approved by our team and is now live on Insane Stays.`,
          "Guests can find it in search and book open dates right away.",
        ],
        buttonLabel: "View your listing",
        buttonPath: `/properties/${property.id}`,
      },
    ]);
  } catch (error) {
    console.error("Listing approved notification failed:", error.message);
  }

  return outcome;
}

module.exports = {
  notifyListingSubmitted,
  notifyListingApproved,
};
