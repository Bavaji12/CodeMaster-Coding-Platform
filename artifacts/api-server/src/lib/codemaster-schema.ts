import { readFile } from "node:fs/promises";
import { pool } from "@workspace/db";

export async function ensureCodeMasterSchema(): Promise<void> {
  const schemaSql = await readFile(
    new URL("./render-schema.sql", import.meta.url),
    "utf8",
  );
  await pool.query(schemaSql);
}
