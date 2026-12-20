import { z } from "zod";
import { opaqueId } from "../validation";

export const attendanceFilters = z
  .strictObject({
    date: z.iso.date().optional(),
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .optional(),
    department: opaqueId.optional(),
    status: z.enum(["Present", "Not Recorded"]).optional(),
    page: z
      .string()
      .regex(/^[1-9]\d{0,4}$/)
      .transform(Number)
      .optional(),
  })
  .refine(({ date, month }) => !date || !month, "Choose either a date or a month.");

export const attendancePunch = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("in") }),
  z.strictObject({ action: z.literal("out"), attendanceId: opaqueId }),
]);

export type AttendanceFilters = z.output<typeof attendanceFilters>;
export type AttendancePunch = z.output<typeof attendancePunch>;
