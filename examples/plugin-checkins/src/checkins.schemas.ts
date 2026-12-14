import { z } from "@openrahat/plugin-sdk";

// PostgreSQL text cannot hold a NUL character.
const text = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/\S/, "must not be blank")
    .regex(/^[^\0]*$/, "must not contain a NUL character");

export const createCheckinSchema = z.strictObject({
  place: text(200),
  note: text(2000).optional(),
});

export const checkinSchema = z.object({
  id: z.uuid(),
  membershipId: z.uuid(),
  place: z.string(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const checkinRowSchema = z.object({
  id: z.string(),
  membership_id: z.string(),
  place: z.string(),
  note: z.string().nullable(),
  created_at: z.date(),
});

export type CreateCheckin = z.infer<typeof createCheckinSchema>;
export type Checkin = z.infer<typeof checkinSchema>;
export type CheckinRow = z.infer<typeof checkinRowSchema>;
