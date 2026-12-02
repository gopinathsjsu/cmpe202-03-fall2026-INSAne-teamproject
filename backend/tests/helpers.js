// Shared helpers for the backend tests.
// Everything is mocked: no network, no database.

const path = require("path");

// Builds a minimal fetch Response.
function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

// Replaces global fetch. The handler receives
// (url, options, callNumber) and returns a response
// or throws to simulate a network failure.
function mockFetch(handler) {
  const original = global.fetch;
  const calls = [];

  global.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return handler(String(url), options, calls.length);
  };

  return {
    calls,
    restore() {
      global.fetch = original;
    },
  };
}

// Puts a fake module in the require cache so the
// code under test loads it instead of the real one.
function stubModule(relativePath, exports) {
  const resolved = require.resolve(
    path.join(__dirname, "..", relativePath)
  );

  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
  };

  return resolved;
}

// Loads a module fresh, ignoring anything cached.
function freshRequire(relativePath) {
  const resolved = require.resolve(
    path.join(__dirname, "..", relativePath)
  );

  delete require.cache[resolved];
  return require(resolved);
}

// Lets fire-and-forget promise chains finish.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// Sets env vars and returns a function that restores them.
function setEnv(values) {
  const previous = {};

  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];

    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  };
}

module.exports = {
  jsonResponse,
  mockFetch,
  stubModule,
  freshRequire,
  flush,
  setEnv,
};
