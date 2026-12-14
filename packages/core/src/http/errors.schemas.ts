import { z } from "zod";

/** The one shape of a 400. */
export const validationErrorSchema = z.object({
  statusCode: z.literal(400),
  message: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })),
});

export const errorSchema = z.object({
  statusCode: z.number().int(),
  message: z.string(),
  error: z.string().optional(),
});

export type InputIssue = z.infer<typeof validationErrorSchema>["errors"][number];
