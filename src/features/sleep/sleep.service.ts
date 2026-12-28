import { query } from '../../config/database';
import { logger } from '../../utils/logger';
import { DatabaseError, toError, type ReadOptions } from '../../utils/errors';
import { averageHours, pairNights, type SleepNight } from './sleep';

export interface SleepProgress { nights: SleepNight[]; avgHours: number | null }

export class SleepService {
  /**
   * Horas dormidas nos últimos `days` dias, a partir da hora em que os hábitos
   * `fui_dormir` e `acordei` foram marcados (`daily_habits.completed_at`).
   */
  public async getProgress(userId: number, days: number, { strict = false }: ReadOptions = {}): Promise<SleepProgress> {
    try {
      // 1 dia extra para trás: o "fui dormir" do primeiro dia da janela fica no dia anterior.
      const { rows } = await query<{ habit_key: string; brasilia_date: string; completed_at: Date }>(
        `SELECT habit_key, brasilia_date::text, completed_at FROM daily_habits
         WHERE user_id = $1 AND habit_key IN ('fui_dormir', 'acordei') AND completed
           AND completed_at IS NOT NULL
           AND brasilia_date >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - $2::int`,
        [userId, days]
      );
      const beds = rows.filter(r => r.habit_key === 'fui_dormir').map(r => new Date(r.completed_at));
      const wakes = rows.filter(r => r.habit_key === 'acordei').map(r => ({ date: r.brasilia_date, at: new Date(r.completed_at) }));
      const nights = pairNights(beds, wakes).slice(-days);
      return { nights, avgHours: averageHours(nights) };
    } catch (e) {
      const error = new DatabaseError(toError(e).message);
      logger.error('Erro ao calcular o sono:', error);
      if (strict) throw error;
      return { nights: [], avgHours: null };
    }
  }
}

export const sleepService = new SleepService();
