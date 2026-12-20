import { Router, type IRouter } from "express";
import {
  describeDatabaseError,
  getDatabaseErrorCode,
  verifyDatabaseConnection,
} from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";
import { logger } from "../lib/logger";
import { isApplicationReady } from "../lib/readiness";

const router: IRouter = Router();

router.get("/healthz", async (_req, res) => {
  if (!isApplicationReady()) {
    res.status(503).json(
      HealthCheckResponse.parse({
        status: "unavailable",
        error: "The service is starting and its database is not ready yet.",
      }),
    );
    return;
  }

  try {
    await verifyDatabaseConnection();
  } catch (error) {
    logger.warn(
      { code: getDatabaseErrorCode(error) },
      "PostgreSQL health check failed",
    );
    res.status(503).json(
      HealthCheckResponse.parse({
        status: "unavailable",
        error: describeDatabaseError(error),
      }),
    );
    return;
  }

  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

export default router;
