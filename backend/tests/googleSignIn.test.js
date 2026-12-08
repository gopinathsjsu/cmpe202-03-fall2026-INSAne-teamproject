const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const { stubModule, freshRequire, setEnv } = require("./helpers");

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

const GOOD = { sub: "g-123", email: "Pat@Gmail.com", emailVerified: true, name: "Pat Lee" };

// Loads authController with a fake pool and a fake Google verifier.
function load({ google = GOOD, verifyError = null, configured = true, respond = () => [] } = {}) {
  const queries = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        const rows = respond(sql, values);
        if (rows instanceof Error) throw rows;
        return { rows, rowCount: rows.length };
      },
    },
  });

  stubModule("services/googleAuthService", {
    isGoogleConfigured: () => configured,
    verifyGoogleCredential: async () => {
      if (verifyError) throw verifyError;
      return google;
    },
  });

  return { controller: freshRequire("controllers/authController"), queries };
}

let restoreEnv;
test.before(() => {
  restoreEnv = setEnv({ JWT_SECRET: "test-secret" });
});
test.after(() => restoreEnv());

const call = async (controller, body) => {
  const res = fakeResponse();
  await controller.googleSignIn({ body }, res);
  return res;
};

test("returns 503 when Google sign-in isn't configured", async () => {
  const { controller } = load({ configured: false });
  const res = await call(controller, { credential: "x" });
  assert.equal(res.statusCode, 503);
});

test("rejects a token Google's check fails", async () => {
  const { controller, queries } = load({ verifyError: new Error("Wrong recipient") });
  const res = await call(controller, { credential: "forged" });
  assert.equal(res.statusCode, 401);
  assert.equal(queries.length, 0);
});

test("rejects Google accounts whose email isn't verified", async () => {
  const { controller } = load({ google: { ...GOOD, emailVerified: false } });
  const res = await call(controller, { credential: "x" });
  assert.equal(res.statusCode, 401);
});

test("rejects a bad role and a missing credential", async () => {
  const { controller } = load();
  assert.equal((await call(controller, { credential: "x", role: "admin" })).statusCode, 400);
  assert.equal((await call(controller, {})).statusCode, 400);
});

test("known Google account logs straight in", async () => {
  const user = { id: 5, name: "Pat", email: "pat@gmail.com", role: "customer" };
  const { controller } = load({ respond: (sql) => (/google_sub = \$1/.test(sql) ? [user] : []) });

  const res = await call(controller, { credential: "x" });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.user, user);
  assert.equal(jwt.verify(res.body.token, "test-secret").userId, 5);
});

test("existing email account gets Google linked and logs in", async () => {
  const existing = { id: 8, name: "Pat", email: "pat@gmail.com", role: "host", google_sub: null };
  const { controller, queries } = load({
    respond: (sql) => (/LOWER\(email\)/.test(sql) ? [existing] : []),
  });

  const res = await call(controller, { credential: "x" });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.user.role, "host");
  assert.equal(res.body.user.google_sub, undefined);
  const lookup = queries.find((q) => /LOWER\(email\)/.test(q.sql));
  assert.deepEqual(lookup.values, ["pat@gmail.com"]);
  const link = queries.find((q) => /UPDATE users SET google_sub/.test(q.sql));
  assert.deepEqual(link.values, ["g-123", 8]);
});

test("admin accounts can't sign in with Google", async () => {
  const { controller, queries } = load({
    respond: (sql) =>
      /LOWER\(email\)/.test(sql) ? [{ id: 1, name: "A", email: "pat@gmail.com", role: "admin", google_sub: null }] : [],
  });

  const res = await call(controller, { credential: "x" });

  assert.equal(res.statusCode, 403);
  assert.ok(!queries.some((q) => /UPDATE/.test(q.sql)));
});

test("email linked to a different Google account is refused", async () => {
  const { controller } = load({
    respond: (sql) =>
      /LOWER\(email\)/.test(sql) ? [{ id: 8, name: "P", email: "pat@gmail.com", role: "customer", google_sub: "other" }] : [],
  });

  const res = await call(controller, { credential: "x" });
  assert.equal(res.statusCode, 409);
});

test("new person is asked guest or host before an account is made", async () => {
  const { controller, queries } = load();

  const res = await call(controller, { credential: "x" });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { needsRole: true, name: "Pat Lee", email: "pat@gmail.com" });
  assert.equal(res.body.token, undefined);
  assert.ok(!queries.some((q) => /INSERT/.test(q.sql)));
});

test("new person with a role gets an account with no password", async () => {
  const { controller, queries } = load({
    respond: (sql) =>
      /INSERT/.test(sql) ? [{ id: 12, name: "Pat Lee", email: "pat@gmail.com", role: "host" }] : [],
  });

  const res = await call(controller, { credential: "x", role: "host" });

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.user.role, "host");
  const insert = queries.find((q) => /INSERT/.test(q.sql));
  assert.match(insert.sql, /NULL/);
  assert.deepEqual(insert.values, ["Pat Lee", "pat@gmail.com", "host", "g-123"]);
});

test("password login on a Google-only account explains what to do", async () => {
  const { controller } = load({
    respond: () => [{ id: 12, name: "Pat", email: "pat@gmail.com", role: "customer", password_hash: null }],
  });
  const res = fakeResponse();

  await controller.login({ body: { email: "pat@gmail.com", password: "whatever1" } }, res);

  assert.equal(res.statusCode, 401);
  assert.match(res.body.message, /Google sign-in/);
});
