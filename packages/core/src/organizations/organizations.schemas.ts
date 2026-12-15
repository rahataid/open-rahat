import { z } from "zod";
import { emailSchema, nameSchema } from "../members/members.schemas";

export const createOrganizationSchema = z.strictObject({
  slug: z
    .string()
    .max(63)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower-case letters, digits and single hyphens"),
  name: nameSchema,
  adminEmail: emailSchema,
  adminName: nameSchema,
});

export const resetTokenSchema = z.strictObject({
  organizationId: z.uuid(),
  email: emailSchema,
});

export type ResetToken = z.infer<typeof resetTokenSchema>;
export type CreateOrganization = z.infer<typeof createOrganizationSchema>;
