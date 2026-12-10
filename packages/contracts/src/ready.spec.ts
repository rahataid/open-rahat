import { readyResponseSchema } from './ready';

describe('readyResponseSchema', () => {
  it.each(['ready', 'unavailable'])('accepts %s', (status) => {
    expect(readyResponseSchema.parse({ status })).toEqual({ status });
  });

  it.each([
    ['an unknown status', { status: 'starting' }],
    ['a failure detail', { status: 'unavailable', reason: 'connection refused' }],
  ])('rejects %s', (_label, input) => {
    expect(readyResponseSchema.safeParse(input).success).toBe(false);
  });
});
