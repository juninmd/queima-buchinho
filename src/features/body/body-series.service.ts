import { query } from '../../config/database';
import { getBrasiliaDateString } from '../../utils/time';
import { logger } from '../../utils/logger';
import { DatabaseError, toError, type ReadOptions } from '../../utils/errors';

export const BODY_TYPES = ['body_fat', 'muscle_mass', 'weight'] as const;
export type BodyType = (typeof BODY_TYPES)[number];
export interface BodyPoint { date: string; value: number }

export class BodySeriesService {
  /** Último valor de cada dia no período (medida pontual: não soma). */
  public async getSeries(userId: number, type: BodyType, days: number, { strict = false }: ReadOptions = {}): Promise<BodyPoint[]> {
    try {
      const from = new Date(`${getBrasiliaDateString()}T12:00:00-03:00`);
      from.setDate(from.getDate() - (days - 1));
      const { rows } = await query<{ brasilia_date: string; value: string }>(
        `SELECT brasilia_date::text, (array_agg(value ORDER BY created_at DESC))[1] AS value
         FROM user_metrics
         WHERE user_id = $1 AND type = $2 AND brasilia_date >= $3
         GROUP BY brasilia_date ORDER BY brasilia_date`,
        [userId, type, from.toISOString().slice(0, 10)]
      );
      return rows.map(r => ({ date: r.brasilia_date, value: parseFloat(r.value) }));
    } catch (e) {
      const error = new DatabaseError(toError(e).message);
      logger.error(`Erro ao ler a série de ${type}:`, error);
      if (strict) throw error;
      return [];
    }
  }
}

export const bodySeriesService = new BodySeriesService();
