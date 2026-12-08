const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

// Loads the booking controller with a fake pool. `respond(sql, values)`
// returns the rows for each query.
function loadController(respond) {
  const queries = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        const rows = respond(sql, values, queries.length);
        if (rows instanceof Error) throw rows;
        return { rows };
      },
    },
  });

  return { controller: freshRequire("controllers/bookingController"), queries };
}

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

const request = (id, hostId = 5) => ({ params: { id }, user: { id: hostId } });

test("host cancels a confirmed upcoming reservation on their own property", async () => {
  const { controller, queries } = loadController(() => [
    { id: "9", status: "cancelled", property_id: "3" },
  ]);
  const res = fakeResponse();

  await controller.cancelHostBooking(request("9"), res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, "Reservation cancelled successfully");
  assert.equal(res.body.booking.status, "cancelled");
  assert.deepEqual(queries[0].values, ["9", 5]);
});

test("the update only touches the host's own, confirmed, not-started bookings", async () => {
  const { controller, queries } = loadController(() => [{ id: "9" }]);

  await controller.cancelHostBooking(request("9"), fakeResponse());

  const sql = queries[0].sql;
  assert.match(sql, /p\.host_id = \$2/);
  assert.match(sql, /b\.status = 'confirmed'/);
  assert.match(sql, /b\.check_in >=/);
  assert.match(sql, /America\/Los_Angeles/);
});

test("rejects an invalid booking id without touching the database", async () => {
  for (const id of ["abc", "0", "-4", "1.5", "1; DROP TABLE bookings", ""]) {
    const { controller, queries } = loadController(() => []);
    const res = fakeResponse();

    await controller.cancelHostBooking(request(id), res);

    assert.equal(res.statusCode, 400, `id ${JSON.stringify(id)}`);
    assert.equal(queries.length, 0);
  }
});

test("returns 404 for a booking on another host's property", async () => {
  const { controller, queries } = loadController(() => []);
  const res = fakeResponse();

  await controller.cancelHostBooking(request("9", 77), res);

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.message, "Booking not found or access denied");
  assert.equal(queries.length, 2);
  assert.deepEqual(queries[1].values, ["9", 77]);
});

test("returns 409 when the booking is already cancelled", async () => {
  const { controller } = loadController((sql, values, call) =>
    call === 1 ? [] : [{ status: "cancelled" }]
  );
  const res = fakeResponse();

  await controller.cancelHostBooking(request("9"), res);

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.message, "Booking is already cancelled");
});

test("returns 409 when the stay has already started or finished", async () => {
  const { controller } = loadController((sql, values, call) =>
    call === 1 ? [] : [{ status: "confirmed" }]
  );
  const res = fakeResponse();

  await controller.cancelHostBooking(request("9"), res);

  assert.equal(res.statusCode, 409);
  assert.equal(
    res.body.message,
    "A stay that has already started cannot be cancelled"
  );
});

test("returns 500 when the database fails", async () => {
  const { controller } = loadController(() => new Error("down"));
  const res = fakeResponse();
  const original = console.error;
  console.error = () => {};

  try {
    await controller.cancelHostBooking(request("9"), res);
  } finally {
    console.error = original;
  }

  assert.equal(res.statusCode, 500);
});

test("the route exists and only hosts can use it", () => {
  const roles = [];

  stubModule("middleware/authMiddleware", {
    authenticate: function authenticate() {},
    authorize: (role) => {
      const handler = function authorizeRole() {};
      handler.role = role;
      return handler;
    },
  });
  stubModule("config/db", { pool: { query: async () => ({ rows: [] }) } });

  const router = freshRequire("routes/bookingRoutes");
  const layer = router.stack.find(
    (item) => item.route && item.route.path === "/:id/host-cancel"
  );

  assert.ok(layer, "host-cancel route is registered");
  assert.ok(layer.route.methods.patch);

  for (const handler of layer.route.stack) {
    if (handler.handle.role) roles.push(handler.handle.role);
  }

  assert.deepEqual(roles, ["host"]);
});

test("the customer cancel route still belongs to customers", () => {
  stubModule("middleware/authMiddleware", {
    authenticate: function authenticate() {},
    authorize: (role) => {
      const handler = function authorizeRole() {};
      handler.role = role;
      return handler;
    },
  });
  stubModule("config/db", { pool: { query: async () => ({ rows: [] }) } });

  const router = freshRequire("routes/bookingRoutes");
  const layer = router.stack.find(
    (item) => item.route && item.route.path === "/:id/cancel"
  );

  const roles = layer.route.stack
    .map((handler) => handler.handle.role)
    .filter(Boolean);

  assert.deepEqual(roles, ["customer"]);
});
