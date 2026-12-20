const supabaseHost = /^(?:db\.[a-z\d-]+\.supabase\.co|[a-z\d-]+\.pooler\.supabase\.com)$/i;
const encryptedModes = new Set(["require", "verify-ca", "verify-full"]);

export function supabaseDatabaseUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }

  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !supabaseHost.test(url.hostname) ||
    (url.port && url.port !== "5432") ||
    !url.username || !url.password || url.pathname.length <= 1
  ) {
    return undefined;
  }

  // Normalize TLS for copied dashboard URLs and reject explicit weaker modes.
  const sslMode = url.searchParams.get("sslmode") ?? "require";
  const overridesConnection = ["host", "hostaddr", "port", "ssl"].some((parameter) =>
    url.searchParams.has(parameter),
  );
  if (!encryptedModes.has(sslMode) || overridesConnection) return undefined;
  url.searchParams.set("sslmode", sslMode);
  return url.href;
}
