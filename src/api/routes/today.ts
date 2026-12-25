import { HABITS } from '../../config/habits';
import { WATER_CELEBRATION_ML } from '../../config/constants';
import { habitsService } from '../../services/habits.service';
import { metricsService } from '../../services/metrics.service';
import { workoutService } from '../../services/workout.service';
import { prefsService } from '../../features/prefs/prefs.service';
import { waterWindow } from '../../features/prefs/prefs';
import { pauseService } from '../../features/pause/pause.service';
import { getBrasiliaHour, waterTargetAt } from '../../features/reminders/water-pace';
import { getBrasiliaDateString, getBrasiliaDayName } from '../../utils/time';
import { DatabaseError, toError, type ReadOptions } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { HttpError } from '../http';
import type { Router } from '../router';

/** Aqui zero significa "não bebeu, não treinou": com o banco fora, é erro, nunca valor neutro. */
const STRICT: ReadOptions = { strict: true };

/** Estas duas leituras repassam o erro cru do driver, sem registrar. */
function asDatabaseError(e: unknown): never {
  const error = new DatabaseError(toError(e).message);
  logger.error('Erro ao ler treino ou pausa de hoje:', error);
  throw error;
}

export async function buildToday(userId: number) {
  const [habits, water, summary, steps, lastWeight, streak, logged, pauseUntil, prefs] = await Promise.all([
    habitsService.getStatus(userId, STRICT),
    metricsService.getTodaySum(userId, 'water', STRICT),
    metricsService.getDailySummary(userId, STRICT),
    metricsService.getTodayLatest(userId, 'steps', STRICT),
    metricsService.getLastWeight(userId, STRICT),
    workoutService.getStreak(userId, STRICT),
    workoutService.hasLoggedToday(userId).catch(asDatabaseError),
    pauseService.activeUntil(userId).catch(asDatabaseError),
    prefsService.get(userId),
  ]);
  const { start, end } = waterWindow(prefs);

  return {
    date: getBrasiliaDateString(),
    weekday: getBrasiliaDayName(),
    habitDefs: HABITS.map(({ key, emoji, label, category }) => ({ key, emoji, label, category })),
    habits,
    water: {
      ml: water,
      goalMl: prefs.waterGoalMl,
      paceMl: waterTargetAt(getBrasiliaHour(), prefs.waterGoalMl, start, end),
      celebrationMl: WATER_CELEBRATION_ML,
    },
    // Último peso conhecido (não só o de hoje): o app mostra o "peso atual".
    weight: summary?.weight ?? lastWeight,
    body: {
      height: summary?.height ?? null,
      bodyFat: summary?.body_fat ?? null,
      muscleMass: summary?.muscle_mass ?? null,
      steps,
    },
    streak,
    // Mesma reconciliação do relatório das 21:30: workout_logs OU hábito marcado.
    trained: logged || !!habits['treino'],
    cardioDone: !!habits['cardio'],
    pauseUntil,
  };
}

export function todayRoutes(router: Router): void {
  router.add('GET', '/api/app/today', async ({ userId }) => {
    try {
      return await buildToday(userId);
    } catch (e) {
      // 503 = tente de novo; o app mantém o último dia salvo em vez de mostrar tudo zerado.
      if (e instanceof DatabaseError) throw new HttpError(503, 'database_unavailable');
      throw e;
    }
  });
}
