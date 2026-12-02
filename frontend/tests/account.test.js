import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  accountMenuLinks,
  afterLoginPath,
  firstName,
  initials,
} from "../src/utils/account.js";

describe("afterLoginPath", () => {
  test("admins go to the admin dashboard", () => {
    assert.equal(afterLoginPath({ role: "admin" }), "/admin");
  });

  test("guests and hosts go to the main page", () => {
    assert.equal(afterLoginPath({ role: "customer" }), "/");
    assert.equal(afterLoginPath({ role: "host" }), "/");
    assert.equal(afterLoginPath(null), "/");
  });
});

describe("initials", () => {
  test("uses first and last name", () => {
    assert.equal(initials("navaneeth puklath"), "NP");
    assert.equal(initials("Ada  Byron  Lovelace"), "AL");
  });

  test("handles one name and empty values", () => {
    assert.equal(initials("cher"), "C");
    assert.equal(initials("  "), "?");
    assert.equal(initials(undefined), "?");
  });
});

describe("firstName", () => {
  test("returns the first word or a fallback", () => {
    assert.equal(firstName("Insane Stays Admin"), "Insane");
    assert.equal(firstName(""), "Account");
  });
});

describe("accountMenuLinks", () => {
  test("each role gets its own pages", () => {
    assert.ok(accountMenuLinks("customer").some((l) => l.to === "/my-bookings"));
    assert.ok(accountMenuLinks("host").some((l) => l.to === "/host/add-listing"));
    assert.ok(accountMenuLinks("admin").some((l) => l.to === "/admin"));
  });

  test("guests never see host or admin pages", () => {
    const paths = accountMenuLinks("customer").map((l) => l.to);
    assert.ok(!paths.some((p) => p.startsWith("/host") || p.startsWith("/admin")));
  });
});
