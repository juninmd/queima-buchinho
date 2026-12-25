import { startApi } from './helpers';
import { query } from '../../src/config/database';
import { redisService } from '../../src/services/redis.service';

// Serviços reais: só o banco e o Redis são simulados.
jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
jest.mock('../../src/services/redis.service', () => ({
  redisService: { get: jest.fn(), set: jest.fn(), del: jest.fn(), isConnected: () => false },
}));

const db = query as jest.Mock;
const down = new Error('connect ECONNREFUSED 10.0.0.5:5432');

describe('GET /api/app/today com o banco fora do ar', () => {
  let api: Awaited<ReturnType<typeof startApi>>;
  beforeAll(async () => { api = await startApi(7); });
  afterAll(() => api.close());
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (redisService.get as jest.Mock).mockResolvedValue(null);
    db.mockReset().mockRejectedValue(down);
  });
  afterEach(() => jest.restoreAllMocks());

  const expectUnavailable = async () => {
    const res = await api.call('GET', '/api/app/today');
    expect(res.status).toBe(503);
    expect(res.json).toEqual({ error: 'database_unavailable' });
  };

  it('responde 503 em vez de um dia zerado', expectUnavailable);

  it('responde 503 mesmo com os hábitos no cache do Redis', async () => {
    (redisService.get as jest.Mock).mockResolvedValue(JSON.stringify({ treino: true }));
    await expectUnavailable();
  });

  it.each([
    ['água, medidas ou passos', /user_metrics/],
    ['treino e sequência', /workout_logs/],
    ['hábitos', /daily_habits/],
    ['pausa', /MAX\(end_date\)/],
  ])('uma leitura que falha basta: %s', async (_name, pattern) => {
    db.mockImplementation(async (sql: string) => {
      if (pattern.test(sql)) throw down;
      return { rows: /^SELECT SUM/.test(sql.trim()) ? [{ total: null }] : [] };
    });
    await expectUnavailable();
  });

  it('dia sem nenhum registro continua sendo 200 com zeros', async () => {
    db.mockImplementation(async (sql: string) => ({ rows: /^SELECT SUM/.test(sql.trim()) ? [{ total: null }] : [] }));
    const res = await api.call('GET', '/api/app/today');
    expect(res.status).toBe(200);
    expect(res.json).toMatchObject({ streak: 0, trained: false, weight: null, water: { ml: 0 }, pauseUntil: null });
  });
});
