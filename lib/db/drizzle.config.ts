import { defineConfig } from "drizzle-kit";
import { normalizeDatabaseUrl } from "./src/database-config.js";

export default defineConfig({
  schema: "./src/schema/**/*.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: normalizeDatabaseUrl(process.env.DATABASE_URL),
  },
});
