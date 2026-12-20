const POSTGRES_PROTOCOLS = new Set(["postgres:", "postgresql:"]);
const DATABASE_CONNECTION_ERROR_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "28P01",
  "28000",
  "3D000",
  "53300",
  "57P01",
  "57P02",
  "57P03",
]);

export function normalizeDatabaseUrl(value: string | undefined): string {
  const configuredUrl = value?.trim();
  if (!configuredUrl) {
    throw new Error(
      "DATABASE_URL is required. Set it in the service environment.",
    );
  }

  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (!POSTGRES_PROTOCOLS.has(url.protocol) || !url.hostname) {
    throw new Error(
      "DATABASE_URL must use postgres:// or postgresql:// and include a hostname.",
    );
  }

  url.protocol = "postgresql:";
  return url.toString();
}

export function getDatabaseErrorCode(error: unknown): string | undefined {
  const seen = new Set<object>();
  let current: unknown = error;

  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);

    if (
      "code" in current &&
      typeof current.code === "string" &&
      current.code.length > 0
    ) {
      return current.code;
    }

    current = "cause" in current ? current.cause : undefined;
  }

  return undefined;
}

export function isDatabaseConnectionFailure(error: unknown): boolean {
  const code = getDatabaseErrorCode(error);
  return code ? DATABASE_CONNECTION_ERROR_CODES.has(code) : false;
}

export function describeDatabaseError(error: unknown): string {
  switch (getDatabaseErrorCode(error)) {
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "PostgreSQL host could not be resolved. Verify DATABASE_URL points to an active database; Render internal URLs require the database and service to be in the same region.";
    case "28P01":
    case "28000":
      return "PostgreSQL rejected the configured credentials. Verify DATABASE_URL in the service environment.";
    case "3D000":
      return "The PostgreSQL database named in DATABASE_URL does not exist.";
    case "42501":
      return "PostgreSQL denied access. Ensure the configured role can create and use the CodeMaster tables.";
    default:
      return "Database initialization or access failed. Verify DATABASE_URL, the database service status, and role permissions.";
  }
}
