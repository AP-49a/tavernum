import { z } from "zod";
import { email, opaqueId, text } from "../validation";

const status = z.enum(["Active", "Archived", "Invited"]);

export const employeeInput = z.strictObject({
  name: text(100),
  email: z.string().trim().pipe(email),
  code: text(40)
    .transform((code) => code.toUpperCase())
    .optional(),
  designation: text(100),
  departmentId: opaqueId,
  joined: z.iso.date(),
  status,
});
export const employeePatch = employeeInput
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one change.");

const positiveInt = (max: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(max));
export const employeeFilters = z.strictObject({
  q: z.string().trim().max(100).optional(),
  department: opaqueId.optional(),
  status: status.optional(),
  page: positiveInt(100_000).optional(),
  pageSize: positiveInt(100).optional(),
  sort: z.enum(["name", "-name"]).optional(),
});

export type EmployeeInput = z.output<typeof employeeInput>;
export type EmployeePatch = z.output<typeof employeePatch>;
export type EmployeeFilters = z.output<typeof employeeFilters>;
