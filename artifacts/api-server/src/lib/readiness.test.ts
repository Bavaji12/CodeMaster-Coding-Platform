import assert from "node:assert/strict";
import test from "node:test";

test("database-backed API routes report unavailable until initialization completes", async () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL =
    "postgresql://user:readiness-secret@db.example/codemaster";

  const [{ default: app }, { pool }, { setApplicationReady }] =
    await Promise.all([
      import("../app"),
      import("@workspace/db"),
      import("./readiness"),
    ]);
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const [liveness, health, readiness, problems, leaderboard] =
      await Promise.all([
        fetch(`${baseUrl}/api/livez`),
        fetch(`${baseUrl}/api/healthz`),
        fetch(`${baseUrl}/api/readyz`),
        fetch(`${baseUrl}/api/problems`),
        fetch(`${baseUrl}/api/leaderboard?page=1`),
      ]);

    assert.equal(liveness.status, 204);
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), {
      status: "unavailable",
      error: "The service is starting and its database is not ready yet.",
    });
    assert.equal(readiness.status, 503);
    assert.equal(problems.status, 503);
    assert.equal(leaderboard.status, 503);

    setApplicationReady(true);
    const [
      databaseLiveness,
      databaseHealth,
      databaseReadiness,
      unavailableProblems,
      unavailableLeaderboard,
    ] = await Promise.all([
      fetch(`${baseUrl}/api/livez`),
      fetch(`${baseUrl}/api/healthz`),
      fetch(`${baseUrl}/api/readyz`),
      fetch(`${baseUrl}/api/problems`),
      fetch(`${baseUrl}/api/leaderboard?page=1`),
    ]);

    assert.equal(databaseLiveness.status, 204);
    assert.equal(databaseHealth.status, 503);
    const databaseHealthBody: unknown = await databaseHealth.json();
    assert.ok(
      databaseHealthBody &&
        typeof databaseHealthBody === "object" &&
        "status" in databaseHealthBody,
    );
    assert.equal(databaseHealthBody.status, "unavailable");
    assert.equal(databaseReadiness.status, 503);
    const databaseReadinessBody: unknown = await databaseReadiness.json();
    assert.ok(
      databaseReadinessBody &&
        typeof databaseReadinessBody === "object" &&
        "error" in databaseReadinessBody &&
        typeof databaseReadinessBody.error === "string",
    );
    assert.match(
      databaseReadinessBody.error,
      /PostgreSQL host could not be resolved/,
    );
    assert.doesNotMatch(
      JSON.stringify(databaseReadinessBody),
      /readiness-secret/,
    );
    assert.equal(unavailableProblems.status, 503);
    const problemsBody: unknown = await unavailableProblems.json();
    assert.ok(
      problemsBody &&
        typeof problemsBody === "object" &&
        "error" in problemsBody &&
        typeof problemsBody.error === "string",
    );
    assert.match(problemsBody.error, /PostgreSQL host could not be resolved/);
    assert.doesNotMatch(JSON.stringify(problemsBody), /readiness-secret/);
    assert.equal(unavailableLeaderboard.status, 503);
    const leaderboardBody: unknown = await unavailableLeaderboard.json();
    assert.ok(
      leaderboardBody &&
        typeof leaderboardBody === "object" &&
        "error" in leaderboardBody &&
        typeof leaderboardBody.error === "string",
    );
    assert.match(
      leaderboardBody.error,
      /PostgreSQL host could not be resolved/,
    );
    assert.doesNotMatch(JSON.stringify(leaderboardBody), /readiness-secret/);
  } finally {
    setApplicationReady(false);
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await pool.end();

    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  }
});
