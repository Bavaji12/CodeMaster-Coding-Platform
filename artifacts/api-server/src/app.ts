import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { isApplicationReady } from "./lib/readiness";
import {
  describeDatabaseError,
  getDatabaseErrorCode,
  isDatabaseConnectionFailure,
} from "@workspace/db";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.set("trust proxy", 1);
app.use(
  cors({
    origin: process.env.CLIENT_URL || false,
    credentials: true,
  }),
);
app.use(express.json({ limit: "64kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const healthPaths = new Set(["/livez", "/readyz", "/healthz"]);

app.use("/api", (request, response, next) => {
  if (healthPaths.has(request.path) || isApplicationReady()) {
    next();
    return;
  }

  response.status(503).json({
    error: "The service is starting and its database is not ready yet.",
  });
});
app.use("/api", router);
app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API route not found." });
});
app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    next: express.NextFunction,
  ) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (isDatabaseConnectionFailure(error)) {
      logger.error(
        { code: getDatabaseErrorCode(error) },
        "PostgreSQL request failed",
      );
      response.status(503).json({
        error: describeDatabaseError(error),
      });
      return;
    }

    logger.error({ err: error }, "Unhandled API request error");
    response.status(500).json({ error: "The request could not be completed." });
  },
);

export default app;
