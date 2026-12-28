import { startApi } from './helpers';
import { query } from '../../src/config/database';
import { ollamaService } from '../../src/services/ollama.service';
import { redisService } from '../../src/services/redis.service';

// Serviços reais: só o banco, o Redis e a IA são simulados.
jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
jest.mock('../../src/services/redis.service', () => ({
  redisService: { get: jest.fn(), set: jest.fn(), del: jest.fn(), isConnected: () => false },
}));
jest.mock('../../src/services/ollama.service', () => ({ ollamaService: { generateDynamicResponse: jest.fn() } }));

const db = query as jest.Mock;
const down = new Error('connect ECONNREFUSED 10.0.0.5:5432');
const PATHS = [
  '/api/dashboard/daily',
  '/api/dashboard/weekly',
  '/api/dashboard/monthly',
  '/api/dashboard/analysis?range=daily',
  '/api/dashboard/analysis?range=weekly',
  '/api/dashboard/sleep?days=7',
  '/api/dashboard/body?type=weight&days=30',
];

describe('Progresso com o banco fora do ar', () => {
  let api: Awaited<ReturnType<typeof startApi>>;
  beforeAll(async () => { api = await startApi(7); });
  afterAll(() => api.close());
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (redisService.get as jest.Mock).mockResolvedValue(null);
    db.mockReset().mockRejectedValue(down);
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(PATHS)('%s responde 503 em vez de um histórico zerado', async (path) => {
    const res = await api.call('GET', path);
    expect(res.status).toBe(503);
    expect(res.json).toEqual({ error: 'database_unavailable' });
  });

  it('a Mika não comenta nem guarda um período que não deu para ler', async () => {
    await api.call('GET', '/api/dashboard/analysis?range=weekly');
    expect(ollamaService.generateDynamicResponse).not.toHaveBeenCalled();
    expect(redisService.set).not.toHaveBeenCalled();
  });

  it.each([/user_metrics/, /workout_logs/, /daily_habits/])('uma leitura que falha basta: %s', async (pattern) => {
    db.mockImplementation(async (sql: string) => {
      if (pattern.test(sql)) throw down;
      return { rows: [] };
    });
    expect((await api.call('GET', '/api/dashboard/daily')).status).toBe(503);
    expect((await api.call('GET', '/api/dashboard/weekly')).status).toBe(503);
  });

  it.each(PATHS.filter(p => !p.includes('analysis')))('%s sem nenhum registro continua sendo 200', async (path) => {
    db.mockResolvedValue({ rows: [] });
    expect((await api.call('GET', path)).status).toBe(200);
  });
});
