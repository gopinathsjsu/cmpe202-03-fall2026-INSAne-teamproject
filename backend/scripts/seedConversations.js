// ==========================================
// SEED DEMO CONVERSATIONS (LOCAL DEV ONLY)
//
// Creates demo guest accounts and fills the
// inbox with realistic conversations between
// them and the host of the seeded properties.
//
// Safe to run repeatedly: it deletes and
// recreates only the demo guests' conversations.
//
// Usage: npm run seed:messages
//
// To also give YOUR existing customer account
// the main demo guest's conversations:
//   npm run seed:messages -- --for you@example.com
// (Your password is untouched, and existing
// conversations on your account are never deleted.)
//
// Demo guest logins (all share one password):
//   alex.rivera@insanestays.test   <- main demo guest
//   maria.lopez@insanestays.test
//   james.carter@insanestays.test
//   priya.shah@insanestays.test
//   daniel.kim@insanestays.test
//   Password: DemoPass123!
//
// Host side: log in as the existing host that
// owns the seeded properties.
// ==========================================

require("dotenv").config();

const bcrypt = require("bcrypt");
const { pool } = require("../config/db");

const DEMO_PASSWORD = "DemoPass123!";

const GUESTS = {
  alex: { name: "Alex Rivera", email: "alex.rivera@insanestays.test" },
  maria: { name: "Maria Lopez", email: "maria.lopez@insanestays.test" },
  james: { name: "James Carter", email: "james.carter@insanestays.test" },
  priya: { name: "Priya Shah", email: "priya.shah@insanestays.test" },
  daniel: { name: "Daniel Kim", email: "daniel.kim@insanestays.test" },
};

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// Each message: [who, howLongAgo, text, read?]
// who: "guest" or "host". Unread defaults to false
// only where `read` is explicitly false.
const CONVERSATIONS = [
  {
    guest: "alex",
    property: "Shreks Swamp",
    messages: [
      ["guest", 3 * DAY + 2 * HOUR, "Hi! We're booked for the 12th–15th. Is early check-in possible? Our flight lands at 10 AM."],
      ["host", 3 * DAY + HOUR, "Hi Alex, thanks for booking! Let me check with housekeeping and get back to you."],
      ["guest", 3 * DAY + 50 * MIN, "Great, thank you!"],
      ["host", 2 * HOUR, "Good news — the swamp cottage will be ready by 1 PM.\nI'll send the door code the morning of your arrival."],
      ["host", 25 * MIN, "Also, there's free parking right next to the outhouse. Just look for the onion-shaped sign 🧅", false],
    ],
  },
  {
    guest: "alex",
    property: "Underwater Ocean",
    messages: [
      ["guest", 6 * DAY, "Does the underwater suite have WiFi? I need to join a couple of work calls."],
      ["host", 6 * DAY - 3 * HOUR, "Yes! WiFi is fast enough for video calls — around 200 Mbps. The password is on the card by the bed."],
      ["guest", 5 * DAY, "Perfect. Is there an airport transfer from Malé?"],
      ["host", 5 * DAY - 2 * HOUR, "A seaplane transfer is included. Send me your flight number and I'll book it."],
      ["guest", 4 * DAY, "Flight is EK 652, landing 9:40 AM on the 20th."],
      ["host", 50 * MIN, "Seaplane booked for 11 AM. See you soon!", false],
    ],
  },
  {
    guest: "alex",
    property: "Private Tropical Island",
    messages: [
      ["guest", 12 * DAY, "Hi, are pets allowed on the island? We'd love to bring our dog."],
      ["host", 12 * DAY - 4 * HOUR, "Well-behaved dogs are welcome! There's a $50 pet cleaning fee."],
      ["guest", 11 * DAY, "Sounds good. What's your refund policy if we have to cancel?"],
      ["host", 11 * DAY - HOUR, "Full refund up to 14 days before check-in, 50% refund after that."],
      ["guest", 10 * DAY, "Thanks, that's really helpful. We'll confirm by Friday."],
    ],
  },
  {
    guest: "alex",
    property: "Medieval Castle",
    messages: [
      ["guest", 20 * DAY, "Is the castle heated? We're visiting in January."],
      ["host", 20 * DAY - 5 * HOUR, "Every bedroom has a fireplace plus modern radiators, so it stays cozy. Firewood is provided."],
    ],
  },
  {
    guest: "maria",
    property: "Haunted Mansion",
    messages: [
      ["guest", 2 * DAY, "Hello! Are the ghost tours included with the stay?"],
      ["host", 2 * DAY - HOUR, "A guided night tour is included on your first evening, starting at 9 PM."],
      ["guest", 40 * MIN, "Amazing. Can we also get extra towels? There will be six of us.", false],
    ],
  },
  {
    guest: "james",
    property: "Wadi Rum",
    messages: [
      ["guest", DAY + 6 * HOUR, "What's the best way to get to the desert cave from Aqaba airport?"],
      ["host", DAY + 4 * HOUR, "Our driver can pick you up at the airport in a 4x4 — it's about an hour's drive. $40 each way."],
      ["guest", DAY + 3 * HOUR, "Let's do that. Is breakfast included?"],
      ["host", DAY + 2 * HOUR, "Yes, a traditional Bedouin breakfast is served at 8 AM."],
      ["guest", 3 * HOUR, "Perfect — please book the airport pickup for March 3rd.", false],
    ],
  },
  {
    guest: "priya",
    property: "Gingerbread",
    messages: [
      ["guest", 8 * DAY, "Is the cottage suitable for a toddler? Any stairs we should know about?"],
      ["host", 8 * DAY - 2 * HOUR, "It's all on one floor, and we can provide a crib and a high chair on request."],
      ["guest", 7 * DAY, "Wonderful, yes please to both!"],
    ],
  },
  {
    guest: "daniel",
    property: "Five Nights",
    messages: [
      ["guest", 15 * MIN, "Hi, is late check-out possible on Sunday? Our train isn't until 4 PM.", false],
    ],
  },
];

async function upsertGuest(client, guest, passwordHash) {
  const result = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'customer')
     ON CONFLICT (email)
       DO UPDATE SET name = EXCLUDED.name,
                     password_hash = EXCLUDED.password_hash
     RETURNING id`,
    [guest.name, guest.email, passwordHash]
  );

  return result.rows[0].id;
}

async function findProperty(client, titleFragment) {
  const result = await client.query(
    `SELECT p.id, p.host_id
     FROM properties p
     JOIN users u ON u.id = p.host_id
     WHERE p.title ILIKE $1
       AND p.status = 'approved'
       AND u.role = 'host'
     ORDER BY p.id
     LIMIT 1`,
    [`%${titleFragment}%`]
  );

  return result.rows[0] || null;
}

function getTargetEmail() {
  const index = process.argv.indexOf("--for");

  if (index === -1) return null;

  const email = process.argv[index + 1];

  if (!email || email.startsWith("--")) {
    throw new Error("Usage: npm run seed:messages -- --for you@example.com");
  }

  return email.trim().toLowerCase();
}

async function insertConversation(client, conversation, customerId, now) {
  const property = await findProperty(client, conversation.property);

  if (!property) {
    console.warn(
      `Skipping: no approved property matching "${conversation.property}".`
    );
    return 0;
  }

  if (String(property.host_id) === String(customerId)) {
    return 0;
  }

  const lastAgo =
    conversation.messages[conversation.messages.length - 1][1];
  const firstAgo = conversation.messages[0][1];

  // ON CONFLICT: leave a conversation that already exists alone.
  const inserted = await client.query(
    `INSERT INTO conversations
       (property_id, customer_id, host_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (property_id, customer_id) DO NOTHING
     RETURNING id`,
    [
      property.id,
      customerId,
      property.host_id,
      new Date(now - firstAgo),
      new Date(now - lastAgo),
    ]
  );

  if (inserted.rows.length === 0) return 0;

  const conversationId = inserted.rows[0].id;

  for (const [who, ago, text, read = true] of conversation.messages) {
    const sentAt = new Date(now - ago);

    await client.query(
      `INSERT INTO messages
         (conversation_id, sender_id, message_text, created_at, read_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        conversationId,
        who === "guest" ? customerId : property.host_id,
        text,
        sentAt,
        read ? new Date(sentAt.getTime() + 5 * MIN) : null,
      ]
    );
  }

  return conversation.messages.length;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data in production.");
  }

  const targetEmail = getTargetEmail();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const guestIds = {};

    for (const [key, guest] of Object.entries(GUESTS)) {
      guestIds[key] = await upsertGuest(client, guest, passwordHash);
    }

    // Start fresh: remove earlier demo conversations.
    const ids = Object.values(guestIds);

    await client.query(
      `DELETE FROM messages
       WHERE conversation_id IN (
         SELECT id FROM conversations WHERE customer_id = ANY($1)
       )`,
      [ids]
    );

    await client.query(
      "DELETE FROM conversations WHERE customer_id = ANY($1)",
      [ids]
    );

    const now = Date.now();
    let conversationCount = 0;
    let messageCount = 0;

    for (const conversation of CONVERSATIONS) {
      const added = await insertConversation(
        client,
        conversation,
        guestIds[conversation.guest],
        now
      );

      if (added) {
        conversationCount += 1;
        messageCount += added;
      }
    }

    // Optional: copy the main demo guest's conversations
    // onto an existing customer account.
    if (targetEmail) {
      const target = await client.query(
        "SELECT id, role FROM users WHERE LOWER(email) = $1",
        [targetEmail]
      );

      if (!target.rows.length) {
        throw new Error(`No account found for ${targetEmail}.`);
      }

      if (target.rows[0].role !== "customer") {
        throw new Error(
          `${targetEmail} is a ${target.rows[0].role}; --for needs a customer account.`
        );
      }

      let added = 0;

      for (const conversation of CONVERSATIONS) {
        if (conversation.guest !== "alex") continue;

        if (
          await insertConversation(
            client,
            conversation,
            target.rows[0].id,
            now
          )
        ) {
          added += 1;
        }
      }

      console.log(`Added ${added} conversations to ${targetEmail}.`);
    }

    await client.query("COMMIT");

    console.log(
      `Seeded ${conversationCount} conversations and ${messageCount} messages ` +
        `for ${ids.length} demo guests. See the top of this file for logins.`
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Seeding failed:", error.message);
  process.exitCode = 1;
});
