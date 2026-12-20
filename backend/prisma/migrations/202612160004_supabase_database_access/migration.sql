-- NestJS uses the database owner connection. Browser roles have no row policies.
ALTER TABLE "public"."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Department" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Employee" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."EmployeeInvitation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."Holiday" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."AuditEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."AttendanceRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ShiftAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."ShiftTemplate" ENABLE ROW LEVEL SECURITY;
