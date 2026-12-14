import { z } from "@openrahat/plugin-sdk";

export const createNoteSchema = z.strictObject({
  text: z
    .string()
    .min(1)
    .max(2000)
    .regex(/\S/, "must not be blank")
    .regex(/^[^\0]*$/, "must not contain a NUL character"),
});

export const noteSchema = z.object({
  id: z.uuid(),
  membershipId: z.uuid(),
  text: z.string(),
  createdAt: z.iso.datetime(),
});

export const noteParamsSchema = z.strictObject({ id: z.uuid() });

export const noteRowSchema = z.object({
  id: z.string(),
  membership_id: z.string(),
  text: z.string(),
  created_at: z.date(),
});

export type CreateNote = z.infer<typeof createNoteSchema>;
export type Note = z.infer<typeof noteSchema>;
export type NoteRow = z.infer<typeof noteRowSchema>;
