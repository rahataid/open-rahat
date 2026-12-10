import { healthResponseSchema, readyResponseSchema } from '@openrahat/contracts';
import { startApi, type RunningApi } from '../support/processes';

/** The running API against the published schemas. */
describe('API contract', () => {
  let api: RunningApi;

  beforeAll(async () => {
    api = await startApi();
  });

  afterAll(async () => {
    await api?.stop();
  });

  it.each([
    ['/v1/health', 200, healthResponseSchema],
    ['/v1/ready', 503, readyResponseSchema],
  ])('%s answers %i with JSON that matches its schema', async (route, status, schema) => {
    const response = await fetch(`${api.url}${route}`);

    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(schema.safeParse(await response.json())).toMatchObject({ success: true });
  });

  it.each(['/health', '/ready', '/v2/health'])('does not serve %s', async (route) => {
    expect((await fetch(`${api.url}${route}`)).status).toBe(404);
  });
});
