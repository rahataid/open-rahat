import { z } from "zod";

export const roleSchema = z.enum(["admin", "member"]);
export const emailSchema = z.email().max(254);
export const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/\S/, "must not be blank")
  .regex(/^[^\0]*$/, "must not contain a NUL character");

export const createMemberSchema = z.strictObject({
  email: emailSchema,
  displayName: nameSchema,
  role: roleSchema,
});

export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  email: z.string(),
  displayName: z.string(),
  role: roleSchema,
  createdAt: z.iso.datetime(),
});

export const createdMemberSchema = memberSchema.extend({ token: z.string() });

export const memberParamsSchema = z.strictObject({ id: z.uuid() });

export type Role = z.infer<typeof roleSchema>;
export type CreateMember = z.infer<typeof createMemberSchema>;
export type Member = z.infer<typeof memberSchema>;
export type CreatedMember = z.infer<typeof createdMemberSchema>;
