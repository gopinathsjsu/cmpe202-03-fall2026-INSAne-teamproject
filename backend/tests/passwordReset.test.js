const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const { stubModule, freshRequire, setEnv } = require("./helpers");
const service = require("../services/passwordResetService");

// ==========================================
// HELPERS
// ==========================================
function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

// Loads the controller with a fake pool and a fake email
// service. `respond(sql, values)` returns rows per query.
function loadController({ respond = () => [], email = null } = {}) {
  const queries = [];
  const sent = [];

  const run = async (sql, values) => {
    queries.push({ sql, values });
    const rows = respond(sql, values);
    if (rows instanceof Error) throw rows;
    return { rows, rowCount: rows.length };
  };

  stubModule("config/db", {
    pool: {
      query: run,
      connect: async () => ({ query: run, release() {} }),
    },
  });

  stubModule("services/emailService", {
    getAppUrl: () => "https://stays.example",
    isEmailConfigured: () => Boolean(email),
    sendPasswordResetEmail: async (message) => {
      sent.push(message);
      if (email === "fail") throw new Error("SES down");
    },
  });

  return {
    controller: freshRequire("controllers/passwordResetController"),
    queries,
    sent,
  };
}

const ALICE = { id: 7, name: "Alice", email: "alice@example.com" };

// ==========================================
// SERVICE
// ==========================================
test("reset tokens are random, URL-safe, and stored only as a hash", () => {
  const a = service.createResetToken();
  const b = service.createResetToken();

  assert.notEqual(a.token, b.token);
  assert.ok(service.isWellFormedToken(a.token));
  assert.equal(a.tokenHash, service.hashResetToken(a.token));
  assert.match(a.tokenHash, /^[0-9a-f]{64}$/);
  assert.notEqual(a.tokenHash, a.token);
});

test("malformed tokens are rejected before hitting the database", () => {
  for (const bad of [undefined, "", "short", "x".repeat(43) + "!", "a b".repeat(15)]) {
    assert.equal(service.isWellFormedToken(bad), false, String(bad));
  }
});

test("new password rules: at least 8 characters, at most 72 bytes", () => {
  assert.match(service.validateNewPassword("short"), /at least 8/);
  assert.match(service.validateNewPassword(undefined), /at least 8/);
  assert.match(service.validateNewPassword("é".repeat(40)), /too long/);
  assert.equal(service.validateNewPassword("long-enough-1"), null);
});

test("emails are masked on the reset page", () => {
  assert.equal(service.maskEmail("alice@example.com"), "a••••@example.com");
  assert.equal(service.maskEmail("a@x.io"), "a•@x.io");
});

// ==========================================
// REQUEST A RESET
// ==========================================
test("unknown email gets the same answer and creates nothing", async () => {
  const { controller, queries } = loadController({ respond: () => [] });
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: "nobody@example.com" } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.delivery, "admin");
  assert.ok(!queries.some((q) => /INSERT/.test(q.sql)));
});

test("bad email format is a 400", async () => {
  const { controller } = loadController();
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: "not-an-email" } }, res);

  assert.equal(res.statusCode, 400);
});

test("without email set up, the request waits for an admin", async () => {
  const { controller, queries, sent } = loadController({
    respond: (sql) => (/FROM users/.test(sql) ? [ALICE] : []),
  });
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: " Alice@Example.com " } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.delivery, "admin");
  assert.deepEqual(queries[0].values, ["alice@example.com"]);
  const insert = queries.find((q) => /INSERT/.test(q.sql));
  assert.match(insert.sql, /'pending'/);
  assert.equal(sent.length, 0);
});

test("a second request within 15 minutes doesn't create another", async () => {
  const { controller, queries } = loadController({
    respond: (sql) =>
      /FROM users/.test(sql) ? [ALICE] : /requested_at >/.test(sql) ? [{ id: 1 }] : [],
  });
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: ALICE.email } }, res);

  assert.equal(res.statusCode, 200);
  assert.ok(!queries.some((q) => /INSERT/.test(q.sql)));
});

test("with email set up, a one-hour link is emailed and only its hash is stored", async () => {
  const { controller, queries, sent } = loadController({
    email: "on",
    respond: (sql) =>
      /FROM users/.test(sql) ? [ALICE] : /INSERT/.test(sql) ? [{ id: 3 }] : [],
  });
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: ALICE.email } }, res);

  assert.equal(res.body.delivery, "email");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, ALICE.email);
  assert.equal(sent[0].minutes, 60);

  const token = new URL(sent[0].link).searchParams.get("token");
  assert.ok(sent[0].link.startsWith("https://stays.example/reset-password?token="));

  const insert = queries.find((q) => /INSERT/.test(q.sql));
  assert.match(insert.sql, /'emailed'/);
  assert.equal(insert.values[1], service.hashResetToken(token));
  assert.ok(!JSON.stringify(insert.values).includes(token));
});

test("if the email fails, the request falls back to admin approval", async () => {
  const { controller, queries } = loadController({
    email: "fail",
    respond: (sql) =>
      /FROM users/.test(sql) ? [ALICE] : /INSERT/.test(sql) ? [{ id: 3 }] : [],
  });
  const res = fakeResponse();

  await controller.requestPasswordReset({ body: { email: ALICE.email } }, res);

  assert.equal(res.statusCode, 200);
  const fallback = queries.find((q) => /SET status = 'pending'/.test(q.sql));
  assert.ok(fallback, "request moved to pending");
  assert.deepEqual(fallback.values, [3]);
});

// ==========================================
// CHECK LINK AND RESET
// ==========================================
test("checking a valid link returns the masked email", async () => {
  const { token } = service.createResetToken();
  const { controller, queries } = loadController({
    respond: () => [{ email: ALICE.email, expires_at: "2030-01-01T00:00:00Z" }],
  });
  const res = fakeResponse();

  await controller.checkResetToken({ params: { token } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.email, "a••••@example.com");
  assert.equal(queries[0].values[0], service.hashResetToken(token));
  assert.match(queries[0].sql, /expires_at > NOW\(\)/);
});

test("expired, used, or unknown links are rejected", async () => {
  const { token } = service.createResetToken();
  const { controller } = loadController({ respond: () => [] });

  const res = fakeResponse();
  await controller.checkResetToken({ params: { token } }, res);
  assert.equal(res.statusCode, 400);

  const res2 = fakeResponse();
  await controller.resetPassword({ body: { token, password: "new-password-1" } }, res2);
  assert.equal(res2.statusCode, 400);
  assert.match(res2.body.message, /invalid or has expired/);
});

test("resetting changes the password, uses the link, and signs out old sessions", async () => {
  const { token } = service.createResetToken();
  const { controller, queries } = loadController({
    respond: (sql) => (/FOR UPDATE/.test(sql) ? [{ id: 4, user_id: 7 }] : []),
  });
  const res = fakeResponse();

  await controller.resetPassword({ body: { token, password: "brand-new-pass" } }, res);

  assert.equal(res.statusCode, 200);
  const sql = queries.map((q) => q.sql).join("\n");
  assert.match(sql, /BEGIN/);
  assert.match(sql, /password_changed_at = NOW\(\)/);
  assert.match(sql, /SET status = 'used'/);
  assert.match(sql, /SET status = 'expired'/);
  assert.match(sql, /COMMIT/);

  const update = queries.find((q) => /UPDATE users/.test(q.sql));
  const bcrypt = require("bcrypt");
  assert.ok(await bcrypt.compare("brand-new-pass", update.values[0]));
});

test("a short new password is rejected without touching the database", async () => {
  const { token } = service.createResetToken();
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.resetPassword({ body: { token, password: "short" } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});

// ==========================================
// ADMIN
// ==========================================
test("admin approval returns a one-time link and stores only its hash", async () => {
  const { controller, queries } = loadController({
    respond: () => [{ id: 9, expires_at: "2030-01-01T00:00:00Z", name: "Alice", email: ALICE.email }],
  });
  const res = fakeResponse();

  await controller.approvePasswordReset({ params: { id: "9" }, user: { id: 1 } }, res);

  assert.equal(res.statusCode, 200);
  const token = new URLSearchParams(res.body.resetPath.split("?")[1]).get("token");
  assert.ok(service.isWellFormedToken(token));
  assert.equal(queries[0].values[1], service.hashResetToken(token));
  assert.match(queries[0].sql, /status = 'pending'/);
});

test("approving or dismissing a handled request is a 404", async () => {
  const { controller } = loadController({ respond: () => [] });

  const res = fakeResponse();
  await controller.approvePasswordReset({ params: { id: "9" }, user: { id: 1 } }, res);
  assert.equal(res.statusCode, 404);

  const res2 = fakeResponse();
  await controller.dismissPasswordReset({ params: { id: "9" }, user: { id: 1 } }, res2);
  assert.equal(res2.statusCode, 404);

  const res3 = fakeResponse();
  await controller.dismissPasswordReset({ params: { id: "abc" }, user: { id: 1 } }, res3);
  assert.equal(res3.statusCode, 400);
});

// ==========================================
// SESSIONS AFTER A RESET
// ==========================================
test("tokens issued before a password change are signed out", async () => {
  const restore = setEnv({ JWT_SECRET: "test-secret" });
  const changedAt = new Date();
  stubModule("config/db", {
    pool: {
      query: async () => ({
        rows: [{ id: 7, name: "A", email: "a@x.io", role: "customer", password_changed_at: changedAt }],
      }),
    },
  });
  const { authenticate } = freshRequire("middleware/authMiddleware");

  const oldToken = jwt.sign(
    { userId: 7, iat: Math.floor(changedAt.getTime() / 1000) - 60 },
    "test-secret"
  );
  const res = fakeResponse();
  let nextCalled = false;
  await authenticate({ headers: { authorization: `Bearer ${oldToken}` } }, res, () => {
    nextCalled = true;
  });
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);

  const newToken = jwt.sign({ userId: 7 }, "test-secret");
  const req = { headers: { authorization: `Bearer ${newToken}` } };
  await authenticate(req, fakeResponse(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(req.user.password_changed_at, undefined);

  restore();
});
