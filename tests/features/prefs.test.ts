import { DEFAULT_PREFS, isAwakeAt, validatePrefs, waterWindow } from '../../src/features/prefs/prefs';
import { prefsService } from '../../src/features/prefs/prefs.service';
import { query } from '../../src/config/database';
import { waterTargetAt } from '../../src/features/reminders/water-pace';

jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
const mockQuery = query as jest.Mock;

describe('preferências', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('o padrão reproduz a janela de água de sempre (07h às 19h, 2 L)', () => {
    expect(DEFAULT_PREFS.waterGoalMl).toBe(2000);
    expect(waterWindow(DEFAULT_PREFS)).toEqual({ start: 7, end: 19 });
  });

  it('a janela de água acompanha quem acorda e dorme mais tarde', () => {
    const { start, end } = waterWindow({ waterGoalMl: 3000, wakeHour: 9, sleepHour: 23 });
    expect(waterTargetAt(9, 3000, start, end)).toBe(0);
    expect(waterTargetAt(14, 3000, start, end)).toBe(1500);
    expect(waterTargetAt(19, 3000, start, end)).toBe(3000);
  });

  it('só há lembrete entre acordar e dormir', () => {
    const p = { waterGoalMl: 2000, wakeHour: 8, sleepHour: 22 };
    expect([7, 8, 21, 22].map(h => isAwakeAt(p, h))).toEqual([false, true, true, false]);
  });

  it('valida faixas e o passo de 250 ml', () => {
    const ok = { waterGoalMl: 2500, wakeHour: 8, sleepHour: 22 };
    expect(validatePrefs(ok)).toEqual(ok);
    expect(validatePrefs({ ...ok, waterGoalMl: 2600 })).toBeNull();
    expect(validatePrefs({ ...ok, waterGoalMl: 500 })).toBeNull();
    expect(validatePrefs({ ...ok, wakeHour: 3 })).toBeNull();
    expect(validatePrefs({ ...ok, sleepHour: 19 })).toBeNull();
    expect(validatePrefs({ ...ok, wakeHour: 7.5 })).toBeNull();
  });

  it('lê a linha do banco e cai no padrão sem linha ou com o banco fora', async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ water_goal_ml: 3000, wake_hour: 9, sleep_hour: 22 }] });
    expect(await prefsService.get(7)).toEqual({ waterGoalMl: 3000, wakeHour: 9, sleepHour: 22 });
    mockQuery.mockResolvedValueOnce({ rows: [] });
    expect(await prefsService.get(7)).toEqual(DEFAULT_PREFS);
    mockQuery.mockRejectedValueOnce(new Error('db'));
    expect(await prefsService.get(7)).toEqual(DEFAULT_PREFS);
  });

  it('não grava valor inválido', async () => {
    expect(await prefsService.save(7, { waterGoalMl: 1, wakeHour: 7, sleepHour: 23 })).toBeNull();
    expect(mockQuery).not.toHaveBeenCalled();
    mockQuery.mockResolvedValueOnce({ rows: [] });
    expect(await prefsService.save(7, { waterGoalMl: 2500, wakeHour: 7, sleepHour: 23 })).toMatchObject({ waterGoalMl: 2500 });
  });
});
