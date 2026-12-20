import assert from "node:assert/strict";
import test from "node:test";
import {
  describeDatabaseError,
  getDatabaseErrorCode,
  isDatabaseConnectionFailure,
  normalizeDatabaseUrl,
} from "@workspace/db/database-config";

test("normalizes both PostgreSQL URL schemes without losing URL components", () => {
  assert.equal(
    normalizeDatabaseUrl(
      "postgres://user:p%40ss@db.example:5432/codemaster?sslmode=require",
    ),
    "postgresql://user:p%40ss@db.example:5432/codemaster?sslmode=require",
  );
  assert.equal(
    normalizeDatabaseUrl(" postgresql://user:pass@db.example/codemaster "),
    "postgresql://user:pass@db.example/codemaster",
  );
});

test("rejects missing, malformed, or non-PostgreSQL URLs without echoing values", () => {
  assert.throws(
    () => normalizeDatabaseUrl(undefined),
    /DATABASE_URL is required/,
  );
  assert.throws(
    () => normalizeDatabaseUrl("not-a-url-sensitive-value"),
    (error: Error) =>
      error.message.includes("valid PostgreSQL") &&
      !error.message.includes("sensitive-value"),
  );
  assert.throws(
    () => normalizeDatabaseUrl("https://user:secret@example.com/db"),
    (error: Error) =>
      error.message.includes("postgres://") &&
      !error.message.includes("secret"),
  );
});

test("finds connection errors wrapped by the ORM and classifies DNS failures", () => {
  const dnsError = Object.assign(new Error("DNS lookup failed"), {
    code: "ENOTFOUND",
  });
  const wrappedError = new Error("Query failed", { cause: dnsError });

  assert.equal(getDatabaseErrorCode(wrappedError), "ENOTFOUND");
  assert.equal(isDatabaseConnectionFailure(wrappedError), true);
  assert.match(describeDatabaseError(wrappedError), /same region/);
});

test("does not classify ordinary PostgreSQL constraint errors as outages", () => {
  const duplicateError = Object.assign(new Error("Duplicate key"), {
    code: "23505",
  });

  assert.equal(isDatabaseConnectionFailure(duplicateError), false);
});
