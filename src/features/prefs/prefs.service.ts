import { query } from '../../config/database';
import { logger } from '../../utils/logger';
import { DatabaseError, toError } from '../../utils/errors';
import { DEFAULT_PREFS, validatePrefs, type UserPrefs } from './prefs';

export class PrefsService {
  /** Falha de banco ou usuário sem linha: vale o padrão, o lembrete nunca para por causa disso. */
  public async get(userId: number): Promise<UserPrefs> {
    try {
      const { rows } = await query(
        'SELECT water_goal_ml, wake_hour, sleep_hour FROM user_prefs WHERE user_id = $1', [userId]
      );
      if (!rows[0]) return { ...DEFAULT_PREFS };
      return {
        waterGoalMl: Number(rows[0].water_goal_ml),
        wakeHour: Number(rows[0].wake_hour),
        sleepHour: Number(rows[0].sleep_hour),
      };
    } catch (e) {
      logger.error('Erro ao ler preferências:', new DatabaseError(toError(e).message));
      return { ...DEFAULT_PREFS };
    }
  }

  /** `null` quando os valores são inválidos ou o banco falha. */
  public async save(userId: number, prefs: UserPrefs): Promise<UserPrefs | null> {
    const ok = validatePrefs(prefs);
    if (!ok) return null;
    try {
      await query(
        `INSERT INTO user_prefs (user_id, water_goal_ml, wake_hour, sleep_hour, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (user_id)
         DO UPDATE SET water_goal_ml = $2, wake_hour = $3, sleep_hour = $4, updated_at = NOW()`,
        [userId, ok.waterGoalMl, ok.wakeHour, ok.sleepHour]
      );
      return ok;
    } catch (e) {
      logger.error('Erro ao salvar preferências:', new DatabaseError(toError(e).message));
      return null;
    }
  }
}

export const prefsService = new PrefsService();
