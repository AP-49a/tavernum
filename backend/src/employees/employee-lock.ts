import type { Prisma } from "../generated/prisma/client";

export async function lockEmployee(
  db: Prisma.TransactionClient,
  organizationId: string,
  id: string,
) {
  await db.$queryRaw`SELECT id FROM "Employee" WHERE "organizationId" = ${organizationId} AND id = ${id} FOR UPDATE`;
}
