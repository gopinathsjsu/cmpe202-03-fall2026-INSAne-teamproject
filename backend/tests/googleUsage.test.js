const { test, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { setEnv } = require("./helpers");
const {
  tryUseGoogle,
  resetGoogleUsage,
} = require("../services/googleUsage");

let restoreEnv;

beforeEach(() => {
  resetGoogleUsage();
  restoreEnv = setEnv({ GOOGLE_DAILY_LIMIT: undefined });
  mock.method(console, "warn", () => {});
});

afterEach(() => {
  restoreEnv();
  mock.restoreAll();
});

test("allows calls up to the default limit of 100", () => {
  for (let i = 0; i < 100; i += 1) {
    assert.equal(tryUseGoogle(), true);
  }

  assert.equal(tryUseGoogle(), false);
});

test("uses GOOGLE_DAILY_LIMIT when it is set", () => {
  process.env.GOOGLE_DAILY_LIMIT = "2";

  assert.equal(tryUseGoogle(), true);
  assert.equal(tryUseGoogle(), true);
  assert.equal(tryUseGoogle(), false);
});

test("a limit of 0 blocks every call", () => {
  process.env.GOOGLE_DAILY_LIMIT = "0";

  assert.equal(tryUseGoogle(), false);
});

test("ignores invalid limits and uses the default", () => {
  for (const bad of ["abc", "-5", "2.5", ""]) {
    resetGoogleUsage();
    process.env.GOOGLE_DAILY_LIMIT = bad;

    for (let i = 0; i < 100; i += 1) {
      assert.equal(tryUseGoogle(), true, `limit "${bad}"`);
    }

    assert.equal(tryUseGoogle(), false, `limit "${bad}"`);
  }
});

test("reserves several calls at once", () => {
  process.env.GOOGLE_DAILY_LIMIT = "5";

  assert.equal(tryUseGoogle(4), true);
  assert.equal(tryUseGoogle(4), false);
  assert.equal(tryUseGoogle(1), true);
});

test("a refused request does not use up the allowance", () => {
  process.env.GOOGLE_DAILY_LIMIT = "3";

  assert.equal(tryUseGoogle(4), false);
  assert.equal(tryUseGoogle(3), true);
});

test("warns only once per day when the limit is reached", () => {
  process.env.GOOGLE_DAILY_LIMIT = "1";

  tryUseGoogle();
  tryUseGoogle();
  tryUseGoogle();
  tryUseGoogle();

  assert.equal(console.warn.mock.callCount(), 1);
  assert.match(console.warn.mock.calls[0].arguments[0], /limit \(1\)/);
});

test("the count resets when the date changes", () => {
  process.env.GOOGLE_DAILY_LIMIT = "1";
  const RealDate = Date;

  try {
    assert.equal(tryUseGoogle(), true);
    assert.equal(tryUseGoogle(), false);

    // Move the clock forward one day.
    const tomorrow = new RealDate(Date.now() + 24 * 60 * 60 * 1000);
    global.Date = class extends RealDate {
      constructor(...args) {
        return args.length ? new RealDate(...args) : new RealDate(tomorrow);
      }
    };

    assert.equal(tryUseGoogle(), true);
  } finally {
    global.Date = RealDate;
  }
});

test("resetGoogleUsage clears the count", () => {
  process.env.GOOGLE_DAILY_LIMIT = "1";

  assert.equal(tryUseGoogle(), true);
  assert.equal(tryUseGoogle(), false);

  resetGoogleUsage();

  assert.equal(tryUseGoogle(), true);
});
