import { averageHours, pairNights } from '../../src/features/sleep/sleep';
import { sleepService } from '../../src/features/sleep/sleep.service';
import { query } from '../../src/config/database';

jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
const mockQuery = query as jest.Mock;
const at = (iso: string) => new Date(`${iso}-03:00`);

describe('sono', () => {
  it('casa "acordei" com o "fui dormir" da noite anterior', () => {
    const nights = pairNights([at('2026-09-20T23:30:00')], [{ date: '2026-09-21', at: at('2026-09-21T06:45:00') }]);
    expect(nights).toEqual([{ date: '2026-09-21', hours: 7.25 }]);
  });

  it('aceita dormir depois da meia-noite (mesmo dia do acordei)', () => {
    const nights = pairNights([at('2026-09-21T00:30:00')], [{ date: '2026-09-21', at: at('2026-09-21T07:00:00') }]);
    expect(nights[0].hours).toBe(6.5);
  });

  it('descarta noites absurdas e acordei sem fui dormir', () => {
    const wakes = [
      { date: '2026-09-21', at: at('2026-09-21T06:00:00') },
      { date: '2026-09-23', at: at('2026-09-23T06:00:00') },
    ];
    // 06:00 de 21/09 sem dormir antes; 23/09 depois de 36 h do último "fui dormir".
    expect(pairNights([at('2026-09-21T18:00:00')], wakes)).toEqual([]);
  });

  it('usa o fui dormir mais recente quando houve mais de um toque', () => {
    const nights = pairNights(
      [at('2026-09-20T21:00:00'), at('2026-09-20T23:00:00')],
      [{ date: '2026-09-21', at: at('2026-09-21T07:00:00') }]
    );
    expect(nights[0].hours).toBe(8);
  });

  it('média arredondada, ou null sem noites', () => {
    expect(averageHours([])).toBeNull();
    expect(averageHours([{ date: 'a', hours: 7 }, { date: 'b', hours: 6.5 }])).toBe(6.75);
  });

  it('o serviço lê os hábitos e devolve as noites; banco fora vira vazio', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [
      { habit_key: 'fui_dormir', brasilia_date: '2026-09-20', completed_at: at('2026-09-20T23:00:00') },
      { habit_key: 'acordei', brasilia_date: '2026-09-21', completed_at: at('2026-09-21T07:00:00') },
    ] });
    expect(await sleepService.getProgress(7, 7)).toEqual({ nights: [{ date: '2026-09-21', hours: 8 }], avgHours: 8 });
    mockQuery.mockRejectedValueOnce(new Error('db'));
    expect(await sleepService.getProgress(7, 7)).toEqual({ nights: [], avgHours: null });
  });
});
