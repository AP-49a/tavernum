import { BadRequestException } from "@nestjs/common";
import { ApiBody, ApiBodyOptions } from "@nestjs/swagger";
import { z } from "zod";

export function read<Input extends z.ZodType>(
  schema: Input,
  value: unknown,
): z.output<Input> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const issue = result.error.issues[0];
  const field = issue.path.join(".");
  throw new BadRequestException(
    field ? field + ": " + issue.message : issue.message,
  );
}

export function BodySchema(schema: z.ZodType) {
  return ApiBody({
    schema: z.toJSONSchema(schema, { io: "input" }),
  } as ApiBodyOptions);
}

export const text = (limit = 100) => z.string().trim().min(1).max(limit);
export const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
export const opaqueId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
