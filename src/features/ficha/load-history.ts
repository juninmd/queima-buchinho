import { query } from '../../config/database';
import { getBrasiliaDateString } from '../../utils/time';
import { logger } from '../../utils/logger';
import { DatabaseError, toError } from '../../utils/errors';

export interface LoadPoint { date: string; loadKg: number }
export interface LoadHistory { points: LoadPoint[]; recordKg: number | null }

const POINTS_PER_EXERCISE = 12;

/** Recorde = a carga nova supera a maior já registrada (e há histórico para comparar). */
export const isNewRecord = (previousMaxKg: number | null, newKg: number): boolean =>
  previousMaxKg !== null && newKg > previousMaxKg;

export class LoadHistoryService {
  /** Guarda a carga final de um ajuste. Devolve `true` se ela é recorde. Nunca lança: o ajuste já foi salvo. */
  public async record(userId: number, exerciseKey: string, loadKg: number): Promise<boolean> {
    try {
      const { rows } = await query<{ max: string | null }>(
        'SELECT MAX(load_kg) AS max FROM exercise_load_log WHERE user_id = $1 AND exercise_key = $2',
        [userId, exerciseKey]
      );
      const previous = rows[0]?.max != null ? Number(rows[0].max) : null;
      await query(
        `INSERT INTO exercise_load_log (user_id, exercise_key, load_kg, brasilia_date)
         VALUES ($1, $2, $3, $4)`,
        [userId, exerciseKey, loadKg, getBrasiliaDateString()]
      );
      return isNewRecord(previous, loadKg);
    } catch (e) {
      logger.error('Erro ao gravar histórico de carga:', new DatabaseError(toError(e).message));
      return false;
    }
  }

  /** Últimos pontos (a carga final de cada dia) e o recorde de cada exercício. */
  public async getAll(userId: number): Promise<Record<string, LoadHistory>> {
    try {
      const { rows } = await query<{ exercise_key: string; brasilia_date: string; load_kg: string }>(
        `SELECT exercise_key, brasilia_date::text,
                (array_agg(load_kg ORDER BY created_at DESC))[1] AS load_kg
         FROM exercise_load_log WHERE user_id = $1
         GROUP BY exercise_key, brasilia_date ORDER BY exercise_key, brasilia_date`,
        [userId]
      );
      const out: Record<string, LoadHistory> = {};
      for (const r of rows) {
        const h = (out[r.exercise_key] ??= { points: [], recordKg: null });
        const loadKg = Number(r.load_kg);
        h.points.push({ date: r.brasilia_date, loadKg });
        h.recordKg = Math.max(h.recordKg ?? 0, loadKg);
      }
      for (const h of Object.values(out)) h.points = h.points.slice(-POINTS_PER_EXERCISE);
      return out;
    } catch (e) {
      logger.error('Erro ao ler histórico de cargas:', new DatabaseError(toError(e).message));
      return {};
    }
  }
}

export const loadHistoryService = new LoadHistoryService();
