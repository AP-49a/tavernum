import { z } from "zod";
import { supabaseDatabaseUrl } from "./database/supabase-url";

const configSchema = z.object({
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGINS: z.string().default("http://localhost:5174,http://127.0.0.1:5174"),
  INVITE_FRONTEND_ORIGIN: z.string().trim().optional(),
  PUBLIC_WEB_ROOT: z.string().trim().optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  INVITE_FROM_EMAIL: z.string().trim().optional(),
  COOKIE_SECURE: z.stringbool().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export function config() {
  const databaseUrl = supabaseDatabaseUrl(process.env.DATABASE_URL);
  if (!databaseUrl) {
    throw new Error("Set DATABASE_URL to a hosted Supabase Session pooler or direct URI on port 5432. See backend/README.md.");
  }
  const result = configSchema.safeParse(process.env);
  if (!result.success) {
    const keys = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      "Invalid backend settings: " + keys + ". See backend/.env.example.",
    );
  }

  const env = result.data;
  const secureCookie = env.COOKIE_SECURE ?? env.NODE_ENV === "production";
  if (env.NODE_ENV === "production" && !secureCookie) {
    throw new Error("Production requires COOKIE_SECURE=true.");
  }

  const origins = env.FRONTEND_ORIGINS.split(",").map((origin) => {
    const url = new URL(origin.trim());
    if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin.trim()) {
      throw new Error("FRONTEND_ORIGINS must contain exact HTTP or HTTPS origins.");
    }
    return url.origin;
  });
  const inviteOrigin = env.INVITE_FRONTEND_ORIGIN || origins[0];
  if (
    !origins.includes(inviteOrigin) ||
    (secureCookie && !inviteOrigin.startsWith("https://"))
  ) {
    throw new Error(
      "The invitation origin must be an allowed frontend origin and use HTTPS with secure cookies.",
    );
  }
  if (Boolean(env.RESEND_API_KEY) !== Boolean(env.INVITE_FROM_EMAIL)) {
    throw new Error("Set RESEND_API_KEY and INVITE_FROM_EMAIL together.");
  }
  return { ...env, DATABASE_URL: databaseUrl, secureCookie, origins, inviteOrigin };
}
