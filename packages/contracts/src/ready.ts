import { z } from 'zod';

/** Response of `GET /v1/ready`: 200 for `ready`, 503 for `unavailable`. */
export const readyResponseSchema = z.strictObject({
  status: z.enum(['ready', 'unavailable']),
});

export type ReadyResponse = z.infer<typeof readyResponseSchema>;
