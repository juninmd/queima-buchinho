import { startApi } from './helpers';
import { query } from '../../src/config/database';

// Serviços reais com o banco fora: a rota não pode responder 200 para o que não foi gravado.
jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
jest.mock('../../src/services/redis.service', () => ({
  redisService: { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn(), isConnected: () => false },
}));

describe('escrita com o banco fora do ar', () => {
  let api: Awaited<ReturnType<typeof startApi>>;
  beforeAll(async () => { api = await startApi(7); });
  afterAll(() => api.close());
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (query as jest.Mock).mockRejectedValue(new Error('connect ECONNREFUSED'));
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['PUT', '/api/habits/leitura', { completed: true }],
    ['PUT', '/api/habits/treino', { completed: true }],
    ['POST', '/api/ficha/done', undefined],
    ['POST', '/api/ficha/cardio', undefined],
    ['POST', '/api/workout/reset', undefined],
    ['POST', '/api/push/action', { action: 'water_300' }],
    ['POST', '/api/push/action', { action: 'meal_almoco' }],
  ])('%s %s %j responde 500 sem expor o erro do banco', async (method, path, body) => {
    const res = await api.call(method, path, body);
    expect(res.status).toBe(500);
    expect(res.json).toEqual({ error: 'internal_error' });
  });
});
