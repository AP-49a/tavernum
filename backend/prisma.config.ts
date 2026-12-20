import "dotenv/config";
import { defineConfig } from "prisma/config";
import { supabaseDatabaseUrl } from "./src/database/supabase-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: supabaseDatabaseUrl(process.env.DATABASE_URL) },
});
