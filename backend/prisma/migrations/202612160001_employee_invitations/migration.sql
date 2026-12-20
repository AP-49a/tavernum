ALTER TABLE "Organization" ADD COLUMN "employeeSequence" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "EmployeeInvitation" (
    "employeeId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "EmployeeInvitation_pkey" PRIMARY KEY ("employeeId"),
    CONSTRAINT "EmployeeInvitation_employeeId_fkey" FOREIGN KEY ("employeeId")
        REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "EmployeeInvitation_tokenHash_key" ON "EmployeeInvitation"("tokenHash");
