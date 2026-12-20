CREATE TABLE "AttendanceRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "checkIn" TIMESTAMPTZ(3) NOT NULL,
    "checkOut" TIMESTAMPTZ(3),
    CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AttendanceRecord_organizationId_employeeId_fkey" FOREIGN KEY ("organizationId", "employeeId")
        REFERENCES "Employee"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AttendanceRecord_check_order" CHECK ("checkOut" IS NULL OR "checkOut" >= "checkIn")
);

CREATE UNIQUE INDEX "AttendanceRecord_organizationId_employeeId_workDate_key"
    ON "AttendanceRecord"("organizationId", "employeeId", "workDate");
CREATE INDEX "AttendanceRecord_organizationId_workDate_idx"
    ON "AttendanceRecord"("organizationId", "workDate");
CREATE UNIQUE INDEX "AttendanceRecord_one_open_punch"
    ON "AttendanceRecord"("organizationId", "employeeId") WHERE "checkOut" IS NULL;
