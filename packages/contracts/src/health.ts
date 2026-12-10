import { z } from 'zod';

/** Response of `GET /v1/health`. */
export const healthResponseSchema = z.strictObject({
  status: z.literal('ok'),
  service: z.literal('openrahat-api'),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
