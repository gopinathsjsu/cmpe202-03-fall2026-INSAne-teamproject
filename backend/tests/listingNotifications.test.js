const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

const HOST = { id: 4, name: "Test Host", email: "host@example.com" };
const ADMINS = [
  { name: "Admin One", email: "a1@example.com" },
  { name: "Admin Two", email: "a2@example.com" },
];
const LISTING = { id: 31, host_id: 4, title: "Lake House", city: "Tahoe", state: "California" };

// Loads the service with a fake database and a fake email service.
function load({ emailOn = true, failEmailTo = null, failChat = false } = {}) {
  const queries = [];
  const sent = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        if (failChat && /support_/.test(sql)) throw new Error("chat down");
        if (/FROM users WHERE id/.test(sql)) return { rows: [HOST] };
        if (/role = 'admin'/.test(sql)) return { rows: ADMINS };
        if (/INSERT INTO support_conversations/.test(sql)) return { rows: [{ id: 77 }] };
        return { rows: [] };
      },
    },
  });

  stubModule("services/emailService", {
    isEmailConfigured: () => emailOn,
    sendNotificationEmail: async (message) => {
      if (message.to === failEmailTo) throw new Error("SES rejected");
      sent.push(message);
    },
  });

  return { service: freshRequire("services/listingNotifications"), queries, sent };
}

test("new listing: automatic chat message from the host and an email to every admin", async () => {
  const { service, queries, sent } = load();

  const outcome = await service.notifyListingSubmitted(LISTING);

  assert.deepEqual(outcome, { chat: true, emailed: 2 });

  const message = queries.find((q) => /INSERT INTO support_messages/.test(q.sql));
  assert.match(message.sql, /is_automated/);
  assert.equal(message.values[0], 77);
  assert.equal(message.values[1], HOST.id, "sent from the host so admins see it as unread");
  assert.match(message.values[2], /New listing submitted for approval: "Lake House" in Tahoe, California/);

  assert.deepEqual(sent.map((m) => m.to), ["a1@example.com", "a2@example.com"]);
  assert.equal(sent[0].subject, "New listing to review: Lake House");
  assert.match(sent[0].lines[0], /Test Host \(host@example.com\) submitted "Lake House"/);
  assert.equal(sent[0].buttonPath, "/admin");
});

test("edited listing says it was sent for review again", async () => {
  const { service, queries, sent } = load();

  await service.notifyListingSubmitted(LISTING, { resubmitted: true });

  const message = queries.find((q) => /INSERT INTO support_messages/.test(q.sql));
  assert.match(message.values[2], /updated and sent for review again/);
  assert.equal(sent[0].subject, "Listing updated for review: Lake House");
});

test("approval: automatic chat message from the admin and an email to the host", async () => {
  const { service, queries, sent } = load();

  const outcome = await service.notifyListingApproved(LISTING, 1);

  assert.deepEqual(outcome, { chat: true, emailed: 1 });

  const message = queries.find((q) => /INSERT INTO support_messages/.test(q.sql));
  assert.equal(message.values[1], 1, "sent from the admin so the host sees it as unread");
  assert.match(message.values[2], /Your listing "Lake House" in Tahoe, California has been approved/);

  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "host@example.com");
  assert.equal(sent[0].subject, "Your listing is live: Lake House");
  assert.equal(sent[0].buttonPath, "/properties/31");
});

test("the host's chat is created if missing and reopened if closed", async () => {
  const { service, queries } = load();

  await service.notifyListingApproved(LISTING, 1);

  const conversation = queries.find((q) => /INSERT INTO support_conversations/.test(q.sql));
  assert.match(conversation.sql, /ON CONFLICT \(host_id\)/);
  assert.match(conversation.sql, /status = 'open'/);
  assert.deepEqual(conversation.values, [4, "Listing updates"]);
});

test("without email set up, the chat message still goes out", async () => {
  const { service, sent } = load({ emailOn: false });

  const outcome = await service.notifyListingApproved(LISTING, 1);

  assert.deepEqual(outcome, { chat: true, emailed: 0 });
  assert.equal(sent.length, 0);
});

test("one failed email doesn't stop the others", async () => {
  const { service, sent } = load({ failEmailTo: "a1@example.com" });

  const outcome = await service.notifyListingSubmitted(LISTING);

  assert.equal(outcome.emailed, 1);
  assert.deepEqual(sent.map((m) => m.to), ["a2@example.com"]);
});

test("a failed chat message doesn't stop the email, and nothing throws", async () => {
  const { service, sent } = load({ failChat: true });

  const outcome = await service.notifyListingApproved(LISTING, 1);

  assert.deepEqual(outcome, { chat: false, emailed: 1 });
  assert.equal(sent.length, 1);
});

test("listings outside the US show the country name", async () => {
  const { service, queries } = load();

  await service.notifyListingApproved({ ...LISTING, state: "Lisboa", city: "Lisbon", country: "PT" }, 1);

  const message = queries.find((q) => /INSERT INTO support_messages/.test(q.sql));
  assert.match(message.values[2], /"Lake House" in Lisbon, Portugal/);
});
