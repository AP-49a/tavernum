import { z } from "zod";
import { email, text } from "../validation";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time.");

export const onboardingInput = z
  .strictObject({
    name: text(160),
    industry: text(100),
    city: text(100),
    timezone: z.enum(["Asia/Kolkata", "Asia/Dubai", "UTC"]),
    workingDays: z.array(z.enum(days)).min(1).max(7),
    start: time,
    end: time,
    holiday: z.union([z.iso.date(), z.literal("")]).optional(),
    department: text(100),
    inviteEmail: z
      .union([z.string().trim().pipe(email), z.literal("")])
      .optional(),
  })
  .refine((values) => values.end > values.start, {
    path: ["end"],
    message: "End time must be after start time.",
  })
  .refine(
    (values) => new Set(values.workingDays).size === values.workingDays.length,
    { path: ["workingDays"], message: "Select each day once." },
  );

export const departmentInput = z.strictObject({
  name: text(100),
  manager: z.string().trim().max(100).default(""),
  description: z.string().trim().max(600).default(""),
});

export type Onboarding = z.output<typeof onboardingInput>;
export type DepartmentInput = z.output<typeof departmentInput>;
