const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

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

// Loads reviewController with a fake pool. `booking` is what the
// booking lookup returns; `reviewed` says a review already exists.
function load({ booking = null, reviewed = false } = {}) {
  const queries = [];
  const run = async (sql, values) => {
    queries.push({ sql, values });
    if (/FROM bookings/.test(sql)) return { rows: booking ? [booking] : [] };
    if (/SELECT id FROM reviews/.test(sql)) return { rows: reviewed ? [{ id: 9 }] : [] };
    if (/INSERT INTO reviews/.test(sql)) {
      return { rows: [{ id: 1, booking_id: values[0], user_id: values[1], property_id: values[2], rating: values[3], comment: values[4] }] };
    }
    return { rows: [] };
  };

  stubModule("config/db", {
    pool: { query: run, connect: async () => ({ query: run, release() {} }) },
  });

  return { controller: freshRequire("controllers/reviewController"), queries };
}

const UPCOMING = { id: 5, user_id: 3, property_id: 42, status: "confirmed", check_out: "2099-01-02" };
const BODY = { bookingId: 5, rating: 5, comment: "Lovely cottage, great host!" };

async function submit(controller, body = BODY) {
  const res = fakeResponse();
  await controller.createReview({ body, user: { id: 3 } }, res);
  return res;
}

test("a guest can review a booking before the stay happens", async () => {
  const { controller, queries } = load({ booking: UPCOMING });

  const res = await submit(controller);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.review.property_id, 42);
  assert.ok(!queries.some((q) => /CURRENT_DATE/.test(q.sql)), "no checkout-date check");
  assert.ok(queries.some((q) => /COMMIT/.test(q.sql)));
});

test("cancelled bookings can't be reviewed", async () => {
  const { controller, queries } = load({ booking: { ...UPCOMING, status: "cancelled" } });

  const res = await submit(controller);

  assert.equal(res.statusCode, 400);
  assert.ok(!queries.some((q) => /INSERT INTO reviews/.test(q.sql)));
});

test("each booking can be reviewed only once", async () => {
  const { controller } = load({ booking: UPCOMING, reviewed: true });

  const res = await submit(controller);

  assert.equal(res.statusCode, 409);
});

test("someone else's booking is not found", async () => {
  const { controller, queries } = load({ booking: null });

  const res = await submit(controller);

  assert.equal(res.statusCode, 404);
  const lookup = queries.find((q) => /FROM bookings/.test(q.sql));
  assert.deepEqual(lookup.values, [5, 3], "looked up by booking and the signed-in guest");
});

test("rating and comment are still validated", async () => {
  const { controller } = load({ booking: UPCOMING });

  assert.equal((await submit(controller, { ...BODY, rating: 6 })).statusCode, 400);
  assert.equal((await submit(controller, { ...BODY, comment: "short" })).statusCode, 400);
});
