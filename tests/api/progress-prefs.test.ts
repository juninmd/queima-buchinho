import { startApi } from './helpers';

jest.mock('../../src/features/sleep/sleep.service', () => ({
  sleepService: { getProgress: jest.fn().mockResolvedValue({ nights: [{ date: '2026-09-21', hours: 7.5 }], avgHours: 7.5 }) },
}));
jest.mock('../../src/features/body/body-series.service', () => ({
  BODY_TYPES: ['body_fat', 'muscle_mass', 'weight'],
  bodySeriesService: { getSeries: jest.fn().mockResolvedValue([{ date: '2026-09-21', value: 14.5 }]) },
}));
jest.mock('../../src/features/prefs/prefs.service', () => ({
  prefsService: {
    get: jest.fn().mockResolvedValue({ waterGoalMl: 2000, wakeHour: 7, sleepHour: 23 }),
    save: jest.fn(async (_u: number, p: unknown) => p),
  },
}));
jest.mock('../../src/features/ficha/load-history', () => ({
  loadHistoryService: { getAll: jest.fn().mockResolvedValue({ supino: { points: [{ date: '2026-09-21', loadKg: 50 }], recordKg: 50 } }) },
}));

const { sleepService } = jest.requireMock('../../src/features/sleep/sleep.service');
const { bodySeriesService } = jest.requireMock('../../src/features/body/body-series.service');
const { prefsService } = jest.requireMock('../../src/features/prefs/prefs.service');

describe('rotas de progresso e preferências', () => {
  let api: Awaited<ReturnType<typeof startApi>>;
  beforeAll(async () => { api = await startApi(7); });
  afterAll(() => api.close());
  beforeEach(() => jest.clearAllMocks());

  it('sono: devolve as noites e aceita só 7, 30 ou 90 dias', async () => {
    expect((await api.call('GET', '/api/dashboard/sleep')).json.avgHours).toBe(7.5);
    expect(sleepService.getProgress).toHaveBeenCalledWith(7, 7, { strict: true });
    expect((await api.call('GET', '/api/dashboard/sleep?days=30')).status).toBe(200);
    expect((await api.call('GET', '/api/dashboard/sleep?days=5')).status).toBe(400);
  });

  it('composição: série por tipo, com 30 dias por padrão', async () => {
    const res = await api.call('GET', '/api/dashboard/body?type=body_fat');
    expect(res.json).toEqual({ type: 'body_fat', points: [{ date: '2026-09-21', value: 14.5 }] });
    expect(bodySeriesService.getSeries).toHaveBeenCalledWith(7, 'body_fat', 30, { strict: true });
    expect((await api.call('GET', '/api/dashboard/body?type=height')).status).toBe(400);
    expect((await api.call('GET', '/api/dashboard/body')).status).toBe(400);
  });

  it('histórico de cargas por exercício', async () => {
    const res = await api.call('GET', '/api/ficha/loads');
    expect(res.json.history.supino.recordKg).toBe(50);
  });

  it('preferências: lê com limites, grava e recusa valor inválido', async () => {
    const got = await api.call('GET', '/api/prefs');
    expect(got.json.prefs.waterGoalMl).toBe(2000);
    expect(got.json.limits.waterGoalMl.step).toBe(250);
    const ok = await api.call('PUT', '/api/prefs', { waterGoalMl: 2500, wakeHour: 8, sleepHour: 22 });
    expect(ok.json.prefs.waterGoalMl).toBe(2500);
    expect(prefsService.save).toHaveBeenCalledWith(7, { waterGoalMl: 2500, wakeHour: 8, sleepHour: 22 });
    prefsService.save.mockResolvedValueOnce(null);
    expect((await api.call('PUT', '/api/prefs', { waterGoalMl: 2600, wakeHour: 8, sleepHour: 22 })).status).toBe(400);
    expect((await api.call('PUT', '/api/prefs', { waterGoalMl: 2500 })).status).toBe(400);
  });
});
