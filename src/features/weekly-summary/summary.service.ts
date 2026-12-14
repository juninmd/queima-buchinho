import { query } from '../../config/database';
import { HABITS } from '../../config/habits';
import { dashboardService } from '../../services/dashboard.service';
import { logger } from '../../utils/logger';
import { DatabaseError, toError } from '../../utils/errors';
import { prefsService } from '../prefs/prefs.service';
import { sleepService } from '../sleep/sleep.service';
import type { WeeklySummary } from './summary';

const DAYS = 7;
const GOOD_ENOUGH = 5;

async function worstHabit(userId: number): Promise<WeeklySummary['worstHabit']> {
  try {
    const { rows } = await query<{ habit_key: string; done: string }>(
      `SELECT habit_key, COUNT(*) FILTER (WHERE completed) AS done FROM daily_habits
       WHERE user_id = $1 AND brasilia_date >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - 6
       GROUP BY habit_key`,
      [userId]
    );
    const done = new Map(rows.map(r => [r.habit_key, Number(r.done)]));
    const worst = HABITS.map(h => ({ emoji: h.emoji, label: h.label, done: done.get(h.key) ?? 0 }))
      .sort((a, b) => a.done - b.done)[0];
    return worst && worst.done <= GOOD_ENOUGH ? worst : null;
  } catch (e) {
    logger.error('Erro ao achar o hábito mais falho:', new DatabaseError(toError(e).message));
    return null;
  }
}

/** Reúne os números dos últimos 7 dias e dos 7 anteriores para o card de domingo. */
export async function collectWeeklySummary(userId: number): Promise<WeeklySummary> {
  const [series, prefs, sleep, worst] = await Promise.all([
    dashboardService.getSeries(userId, DAYS * 2),
    prefsService.get(userId),
    sleepService.getProgress(userId, DAYS),
    worstHabit(userId),
  ]);
  const prev = series.slice(0, DAYS);
  const cur = series.slice(DAYS);
  const water = cur.filter(d => d.water > 0);
  const weights = cur.filter(d => d.weight !== null);
  return {
    days: DAYS,
    workouts: cur.filter(d => d.trained).length,
    workoutsPrev: prev.filter(d => d.trained).length,
    avgWaterMl: water.length ? water.reduce((a, d) => a + d.water, 0) / water.length : 0,
    waterGoalMl: prefs.waterGoalMl,
    weightStart: weights[0]?.weight ?? null,
    weightEnd: weights[weights.length - 1]?.weight ?? null,
    sleepAvgHours: sleep.avgHours,
    worstHabit: worst,
  };
}
