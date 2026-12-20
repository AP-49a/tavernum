import { z } from "zod";
import { opaqueId, text } from "../validation";
import { dateOnly } from "../workspace/workspace.service";

const workDate = z.iso.date().refine((date) => date >= "0001-01-01");
const monday = workDate.refine(
  (date) => dateOnly(date).getUTCDay() === 1,
  "Choose a Monday as the start of the workweek.",
);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time.");
const hours = { title: text(100), start: clock, end: clock };
const validHours = ({ start, end }: { start: string; end: string }) => start < end;
const hoursError = {
  path: ["end"],
  message: "End time must be after start time on the same day.",
};
const assignment = z.strictObject({
  ...hours,
  employeeId: opaqueId,
  date: workDate,
  status: z.literal("Draft").optional(),
});

export const createShift = assignment.refine(validHours, hoursError);
export const editShift = assignment
  .extend({ revision: z.number().int().positive() })
  .refine(validHours, hoursError);
export const createTemplate = z
  .strictObject({ ...hours, color: z.enum(["sage", "gold"]).default("sage") })
  .refine(validHours, hoursError);
export const listShifts = z.strictObject({
  week: monday.optional(),
  page: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .transform(Number)
    .optional(),
});
export const publishShifts = z.strictObject({
  week: monday,
  version: z.string().regex(/^[a-f0-9]{64}$/),
});

export type ShiftInput = z.output<typeof createShift>;
export type ShiftEdit = z.output<typeof editShift>;
export type TemplateInput = z.output<typeof createTemplate>;
