"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const { createServer, retrieveAnswer } = require("../src/server");

const token = "test-only-random-secret";
const secretDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "customer-agent-"));
const tokenFilePath = path.join(secretDirectory, "token");
fs.writeFileSync(tokenFilePath, token, { mode: 0o600 });

const server = createServer({ tokenFilePath });
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(secretDirectory, { recursive: true, force: true });
});

test("health endpoint is available without exposing service details", async () => {
  const response = await fetch(`${baseUrl}/healthz`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("chat endpoint requires a valid bearer token", async () => {
  const response = await fetch(`${baseUrl}/v1/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "How do I request access?" }),
  });
  assert.equal(response.status, 401);
});

test("retrieves a supported answer and identifies its source", async () => {
  const response = await fetch(`${baseUrl}/v1/chat`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ message: "How do I request access?" }),
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.source.id, "access-requests");
  assert.match(result.answer, /service desk/);
});

test("returns a safe no-match answer instead of fabricating guidance", () => {
  const result = retrieveAnswer("What is the weather tomorrow?");
  assert.equal(result.source, null);
  assert.match(result.answer, /could not find a supported answer/);
});

test("rejects malformed or oversized user input", async () => {
  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
  const invalid = await fetch(`${baseUrl}/v1/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({ message: " " }),
  });
  assert.equal(invalid.status, 400);

  const oversized = await fetch(`${baseUrl}/v1/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({ message: "a".repeat(5000) }),
  });
  assert.equal(oversized.status, 413);
});
