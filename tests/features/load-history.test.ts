import { isNewRecord, loadHistoryService } from '../../src/features/ficha/load-history';
import { query } from '../../src/config/database';

jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
const mockQuery = query as jest.Mock;

describe('histórico de carga', () => {
  beforeEach(() => jest.clearAllMocks());

  it('recorde só existe com histórico anterior e carga maior', () => {
    expect(isNewRecord(null, 50)).toBe(false);
    expect(isNewRecord(50, 50)).toBe(false);
    expect(isNewRecord(50, 47.5)).toBe(false);
    expect(isNewRecord(50, 52.5)).toBe(true);
  });

  it('grava a carga e avisa quando bate o recorde', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ max: '50.00' }] }).mockResolvedValueOnce({ rows: [] });
    expect(await loadHistoryService.record(7, 'supino', 52.5)).toBe(true);
    expect(mockQuery.mock.calls[1][1]).toEqual([7, 'supino', 52.5, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)]);
  });

  it('primeira carga registrada não é recorde', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ max: null }] }).mockResolvedValueOnce({ rows: [] });
    expect(await loadHistoryService.record(7, 'supino', 40)).toBe(false);
  });

  it('falha de banco não propaga: o ajuste já foi salvo', async () => {
    mockQuery.mockRejectedValueOnce(new Error('db'));
    expect(await loadHistoryService.record(7, 'supino', 40)).toBe(false);
  });

  it('agrupa por exercício, mantém os últimos 12 pontos e o recorde geral', async () => {
    const rows = Array.from({ length: 14 }, (_, i) => ({
      exercise_key: 'supino', brasilia_date: `2026-09-${String(i + 1).padStart(2, '0')}`, load_kg: String(40 + i),
    }));
    mockQuery.mockResolvedValueOnce({ rows });
    const all = await loadHistoryService.getAll(7);
    expect(all.supino.points).toHaveLength(12);
    expect(all.supino.points[0].loadKg).toBe(42);
    expect(all.supino.recordKg).toBe(53);
  });

  it('banco fora devolve histórico vazio', async () => {
    mockQuery.mockRejectedValueOnce(new Error('db'));
    expect(await loadHistoryService.getAll(7)).toEqual({});
  });
});
