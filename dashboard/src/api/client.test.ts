import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveConfig } from '../lib/config';
import { discardAll, pendingCount } from '../lib/queue';
import { installMemoryStorage } from '../test/memory-storage';
import { api, flushQueue } from './client';

const offline = () => Promise.reject(new TypeError('Failed to fetch'));
const answer = (status: number, body: unknown = {}) => () => Promise.resolve(new Response(JSON.stringify(body), { status }));

/** Dois registros feitos sem rede, pela mesma porta que as telas usam. */
async function recordOffline() {
  vi.stubGlobal('fetch', vi.fn(offline));
  await api.logMetric('water', 250);
  await api.setHabit('cafe', true);
  expect(pendingCount()).toBe(2);
}

describe('reenvio da fila offline', () => {
  beforeEach(() => {
    installMemoryStorage();
    saveConfig({ baseUrl: 'http://bot.test', token: 't' });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it.each([401, 403, 408, 429, 500, 502, 503, 504])('HTTP %i mantém tudo e entrega na próxima tentativa', async status => {
    await recordOffline();
    const failing = vi.fn(answer(status));
    vi.stubGlobal('fetch', failing);
    expect(await flushQueue()).toBe(0);
    expect(failing).toHaveBeenCalledTimes(1);
    expect(pendingCount()).toBe(2);

    const healthy = vi.fn(answer(200));
    vi.stubGlobal('fetch', healthy);
    expect(await flushQueue()).toBe(2);
    expect(healthy.mock.calls.map(c => new URL((c as unknown[])[0] as string).pathname)).toEqual(['/api/metrics', '/api/habits/cafe']);
    expect(pendingCount()).toBe(0);
  });

  it.each([400, 404, 422])('HTTP %i é recusa do conteúdo: descarta e segue', async status => {
    await recordOffline();
    vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(answer(status)).mockImplementation(answer(200)));
    expect(await flushQueue()).toBe(1);
    expect(pendingCount()).toBe(0);
  });

  it('com rede, erro do servidor continua aparecendo na hora em vez de ir para a fila', async () => {
    vi.stubGlobal('fetch', vi.fn(answer(503)));
    await expect(api.logMetric('water', 250)).rejects.toThrow('HTTP 503');
    expect(pendingCount()).toBe(0);
  });

  it('descartar esvazia a fila', async () => {
    await recordOffline();
    discardAll();
    expect(pendingCount()).toBe(0);
  });
});
