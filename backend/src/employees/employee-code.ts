import type { Prisma } from "../generated/prisma/client";

export async function nextEmployeeCode(
  db: Prisma.TransactionClient,
  organizationId: string,
) {
  // The counter update locks this workspace until the employee is saved.
  for (;;) {
    const { employeeSequence } = await db.organization.update({
      where: { id: organizationId },
      data: { employeeSequence: { increment: 1 } },
      select: { employeeSequence: true },
    });
    const code = "EMP-" + String(employeeSequence).padStart(3, "0");
    const existing = await db.employee.findUnique({
      where: { organizationId_code: { organizationId, code } },
      select: { id: true },
    });
    if (!existing) return code;
  }
}
