import { healthResponseSchema } from './health';

describe('healthResponseSchema', () => {
  const valid = { status: 'ok', service: 'openrahat-api' };

  it('accepts the documented response', () => {
    expect(healthResponseSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ['an unknown status', { ...valid, status: 'degraded' }],
    ['a missing service', { status: 'ok' }],
    ['an extra field', { ...valid, databaseUrl: 'postgres://example' }],
  ])('rejects %s', (_label, input) => {
    expect(healthResponseSchema.safeParse(input).success).toBe(false);
  });
});
