import assert from "node:assert/strict";
import test from "node:test";
import { createRateLimiter } from "./rateLimit.js";

test("limits each client independently until its fixed window expires", () => {
  let currentTime = 1000;
  const checkLimit = createRateLimiter({
    limit: 2,
    windowMs: 60_000,
    now: () => currentTime,
  });

  assert.equal(checkLimit("client-a"), null);
  assert.equal(checkLimit("client-a"), null);
  assert.equal(checkLimit("client-a"), 60);
  assert.equal(checkLimit("client-b"), null);

  currentTime += 60_000;
  assert.equal(checkLimit("client-a"), null);
});

test("bounds client tracking when no windows have expired", () => {
  const checkLimit = createRateLimiter({
    limit: 2,
    windowMs: 60_000,
    maxClients: 1,
    now: () => 1000,
  });

  assert.equal(checkLimit("client-a"), null);
  assert.equal(checkLimit("client-b"), 60);
});
