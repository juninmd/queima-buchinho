import { bodySeriesService } from '../../src/features/body/body-series.service';
import { query } from '../../src/config/database';

jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
const mockQuery = query as jest.Mock;

describe('série de composição corporal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('converte as linhas em pontos numéricos e filtra pelo tipo e pelo período', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ brasilia_date: '2026-09-01', value: '15.00' }, { brasilia_date: '2026-09-05', value: '14.50' }] });
    const points = await bodySeriesService.getSeries(7, 'body_fat', 30);
    expect(points).toEqual([{ date: '2026-09-01', value: 15 }, { date: '2026-09-05', value: 14.5 }]);
    const [sql, params] = mockQuery.mock.calls[0];
    expect(sql).toContain('array_agg(value ORDER BY created_at DESC)');
    expect(params.slice(0, 2)).toEqual([7, 'body_fat']);
    expect(params[2]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('banco fora devolve lista vazia', async () => {
    mockQuery.mockRejectedValueOnce(new Error('db'));
    expect(await bodySeriesService.getSeries(7, 'weight', 90)).toEqual([]);
  });
});
