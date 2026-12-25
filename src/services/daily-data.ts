import type TelegramBot from 'node-telegram-bot-api';
import { habitsService, type HabitStatus } from './habits.service';
import { metricsService } from './metrics.service';
import { workoutService } from './workout.service';
import { logger } from '../utils/logger';

export interface DailyData { status: HabitStatus; water: number; streak: number; trained: boolean }

export const RETRY_DELAYS_MS = [2_000, 4_000, 8_000];

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Dados do fechamento, todos ou nenhum: com o banco fora do ar, zeros virariam nota 0 e
 * "não treinou" para quem fez tudo. Tenta de novo (reinício do Postgres) e só então lança.
 */
export async function readDailyData(bot: TelegramBot, userId: number, delaysMs = RETRY_DELAYS_MS): Promise<DailyData> {
  for (let attempt = 0; ; attempt++) {
    try {
      const [status, water, streak, check] = await Promise.all([
        habitsService.getStatus(userId, { strict: true }),
        metricsService.getTodaySum(userId, 'water', { strict: true }),
        workoutService.getStreak(userId, { strict: true }),
        workoutService.checkDailyMessages(bot, userId),
      ]);
      return { status, water, streak, trained: check.trained };
    } catch (error) {
      if (attempt >= delaysMs.length) throw error;
      logger.warn(`[Scheduler] Dados do dia indisponíveis. Nova tentativa em ${delaysMs[attempt]}ms.`);
      await sleep(delaysMs[attempt]);
    }
  }
}
