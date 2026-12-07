import type { Database } from '@repo/db';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports db up when the query succeeds', async () => {
    const fakeDb = {
      execute: () => Promise.resolve([{ '?column?': 1 }]),
    } as unknown as Database;
    const controller = new HealthController(fakeDb);

    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.db).toBe('up');
  });

  it('reports db down when the query throws', async () => {
    const fakeDb = {
      execute: () => Promise.reject(new Error('no connection')),
    } as unknown as Database;
    const controller = new HealthController(fakeDb);

    const result = await controller.check();

    expect(result.db).toBe('down');
  });
});
