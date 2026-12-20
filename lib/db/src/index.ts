import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import {
  describeDatabaseError,
  getDatabaseErrorCode,
  normalizeDatabaseUrl,
} from "./database-config";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
  max: 10,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
  keepAlive: true,
  ssl: {
    rejectUnauthorized: false,
  },
});

pool.on("error", (error: Error & { code?: string }) => {
  const code = getDatabaseErrorCode(error);
  console.error(
    code
      ? `Unexpected PostgreSQL pool error (${code}).`
      : "Unexpected PostgreSQL pool error.",
  );
});

export const db = drizzle(pool, { schema });

export async function verifyDatabaseConnection(): Promise<void> {
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    throw new Error(describeDatabaseError(error), { cause: error });
  }
}

export {
  describeDatabaseError,
  getDatabaseErrorCode,
  isDatabaseConnectionFailure,
  normalizeDatabaseUrl,
} from "./database-config";

export * from "./schema";
