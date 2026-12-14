import test from "node:test";
import assert from "node:assert/strict";
import { apiRateLimit } from "../src/middleware/rateLimit.js";

test("production API rate limiter returns 429 after the per-IP threshold", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  let allowed = 0;
  let status = 200;
  let body;
  const req = { ip: `rate-limit-test-${Date.now()}`, socket: {} };
  const headers = {};
  const res = {
    setHeader: (name, value) => { headers[name] = value; },
    status(code) { status = code; return this; },
    json(value) { body = value; return this; },
  };
  try {
    for (let i = 0; i < 300; i++) apiRateLimit(req, res, () => { allowed++; });
    apiRateLimit(req, res, () => { allowed++; });
    assert.equal(allowed, 300);
    assert.equal(status, 429);
    assert.equal(body.error, "rate-limit-exceeded");
    assert.equal(headers["RateLimit-Limit"], "300");
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
