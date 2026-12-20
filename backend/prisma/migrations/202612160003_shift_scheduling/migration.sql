CREATE TYPE "ShiftStatus" AS ENUM ('Draft', 'Published');
CREATE TYPE "ShiftTemplateColor" AS ENUM ('sage', 'gold');

CREATE TABLE "ShiftAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "workDate" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "status" "ShiftStatus" NOT NULL DEFAULT 'Draft',
    "revision" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShiftAssignment_organizationId_employeeId_fkey" FOREIGN KEY ("organizationId", "employeeId")
        REFERENCES "Employee"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShiftAssignment_same_day_hours" CHECK ("startMinute" >= 0 AND "endMinute" <= 1439 AND "startMinute" < "endMinute")
);

CREATE UNIQUE INDEX "ShiftAssignment_organizationId_id_key" ON "ShiftAssignment"("organizationId", "id");
CREATE INDEX "ShiftAssignment_organizationId_workDate_idx" ON "ShiftAssignment"("organizationId", "workDate");
CREATE INDEX "ShiftAssignment_organizationId_employeeId_workDate_idx" ON "ShiftAssignment"("organizationId", "employeeId", "workDate");

CREATE TABLE "ShiftTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    "color" "ShiftTemplateColor" NOT NULL DEFAULT 'sage',
    CONSTRAINT "ShiftTemplate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShiftTemplate_organizationId_fkey" FOREIGN KEY ("organizationId")
        REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShiftTemplate_same_day_hours" CHECK ("startMinute" >= 0 AND "endMinute" <= 1439 AND "startMinute" < "endMinute")
);

CREATE INDEX "ShiftTemplate_organizationId_title_idx" ON "ShiftTemplate"("organizationId", "title");
