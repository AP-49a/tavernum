import { z } from "zod";
import { email, text } from "../validation";

const address = z.string().trim().pipe(email);

export const registerInput = z.strictObject({
  name: text(100),
  business: text(160),
  email: address,
  password: z.string().min(8).max(128),
  size: text(80),
  industry: text(100),
});

export const loginInput = z.strictObject({
  email: address,
  password: z.string().min(1).max(128),
});

export const invitationInput = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export const acceptInvitationInput = invitationInput.extend({
  password: z.string().min(8).max(128),
});

export type Registration = z.output<typeof registerInput>;
export type Login = z.output<typeof loginInput>;
