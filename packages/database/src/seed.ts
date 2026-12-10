import { createClient } from './client';

/** Synthetic values only. Safe to run any number of times. */
const MARKERS = [
  { key: 'data.kind', value: 'synthetic' },
  { key: 'seed.version', value: '1' },
];

export async function seed(url: string): Promise<number> {
  const client = createClient(url);
  try {
    for (const marker of MARKERS) {
      await client.systemMarker.upsert({
        where: { key: marker.key },
        create: marker,
        update: { value: marker.value },
      });
    }
    return await client.systemMarker.count();
  } finally {
    await client.$disconnect();
  }
}
