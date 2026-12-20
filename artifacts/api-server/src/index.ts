import app from "./app";
import { logger } from "./lib/logger";
import { ensureCodeMasterSchema } from "./lib/codemaster-schema";
import { seedCodeMasterProblems } from "./lib/codemaster-seed";
import { setApplicationReady } from "./lib/readiness";
import {
  describeDatabaseError,
  getDatabaseErrorCode,
  pool,
  verifyDatabaseConnection,
} from "@workspace/db";

const rawPort = process.env["PORT"] || "10000";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function start(): void {
  const server = app.listen(port, "0.0.0.0", () => {
    logger.info({ port }, "Server listening");

    void initializeDatabase(server);
  });

  server.on("error", (error: Error) => {
    logger.fatal({ err: error }, "Unable to start the API server");
    process.exitCode = 1;
  });
}

async function initializeDatabase(
  server: ReturnType<typeof app.listen>,
): Promise<void> {
  try {
    await verifyDatabaseConnection();
    await ensureCodeMasterSchema();
    await seedCodeMasterProblems();
    setApplicationReady(true);
    logger.info("PostgreSQL is ready; CodeMaster problems are seeded");
  } catch (error: unknown) {
    setApplicationReady(false);
    logger.fatal(
      {
        code: getDatabaseErrorCode(error),
        reason: describeDatabaseError(error),
      },
      "Database initialization failed; refusing to serve API requests",
    );
    server.close();
    void pool.end().then(
      () => {
        process.exitCode = 1;
      },
      (closeError: unknown) => {
        logger.error(
          { code: getDatabaseErrorCode(closeError) },
          "Unable to close the PostgreSQL pool after startup failure",
        );
        process.exitCode = 1;
      },
    );
  }
}

start();
