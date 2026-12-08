import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './test-setup';
import { addWater, fetchToday, loadConfig, markHabit, saveConfig, syncQueue } from './api';
import { loadQueue } from './queue';

describe('api', () => {
  beforeEach(() => { localStorage.clear(); saveConfig({ baseUrl: 'https://x.test/', token: 't' }); });
  afterEach(() => vi.unstubAllGlobals());
  it('HTTP de erro vira exceção', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    await expect(fetchToday()).rejects.toThrow('HTTP 500');
  });
  it('API fora do ar: água vai para a fila e sincroniza depois', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('off'); }));
    expect(await addWater(250)).toBe(true);
    expect(loadQueue()).toHaveLength(1);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
    expect(await syncQueue()).toBe(1); expect(loadQueue()).toHaveLength(0);
  });
  it('401 (pareamento revogado) apaga a conexão', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 401 })));
    await expect(fetchToday()).rejects.toThrow('Pareamento revogado');
    expect(loadConfig()).toBeNull();
  });
  it('sem config usa mock e não enfileira', async () => {
    localStorage.clear();
    expect(await addWater(250)).toBe(false); expect(loadQueue()).toHaveLength(0);
  });
  it('hábito vai para a API com o campo `completed` e rede fora entra na fila', async () => {
    const f = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    expect(await markHabit('cafe', true)).toBe(false);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://x.test/api/habits/cafe');
    expect(JSON.parse(init.body as string)).toEqual({ completed: true });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect(await markHabit('almoco', true)).toBe(true); expect(loadQueue()).toHaveLength(1);
  });
  it('água envia Idempotency-Key e o reenvio da fila reaproveita a mesma chave', async () => {
    const keys: string[] = [];
    const rec = (init?: RequestInit): void => { keys.push((init?.headers as Record<string, string>)['Idempotency-Key']); };
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => { rec(init); throw new TypeError('off'); }));
    await addWater(250);
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => { rec(init); return new Response('{}', { status: 200 }); }));
    await syncQueue();
    expect(keys).toHaveLength(2); expect(keys[0]).toBeTruthy(); expect(keys[1]).toBe(keys[0]);
  });
  it('recusa 4xx da API não entra na fila e é mostrada', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 400 })));
    await expect(addWater(250)).rejects.toThrow('HTTP 400');
    expect(loadQueue()).toHaveLength(0);
  });
  it('ação inválida na fila é descartada e não trava as seguintes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('off'); }));
    await markHabit('x', true); await addWater(250);
    const f = vi.fn(async (u: string) => new Response('{}', { status: u.includes('/habits/') ? 404 : 200 }));
    vi.stubGlobal('fetch', f);
    expect(await syncQueue()).toBe(1); expect(loadQueue()).toHaveLength(0);
  });
  it('resposta que não é JSON e rede caída viram mensagens claras', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>portal</html>', { status: 200 })));
    await expect(fetchToday()).rejects.toThrow('Resposta inválida');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(fetchToday()).rejects.toThrow('Sem rede');
  });
});
