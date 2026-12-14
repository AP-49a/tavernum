import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_ORIGINS: z
    .string()
    .default("http://localhost:5174,http://127.0.0.1:5174"),
  COOKIE_SECURE: z.stringbool().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export function config() {
  const result = configSchema.safeParse(process.env);
  if (!result.success) {
    const keys = result.error.issues
      .map((issue) => issue.path.join("."))
      .join(", ");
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
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.origin !== origin.trim()
    ) {
      throw new Error(
        "FRONTEND_ORIGINS must contain exact HTTP or HTTPS origins.",
      );
    }
    return url.origin;
  });
  return { ...env, secureCookie, origins };
}
