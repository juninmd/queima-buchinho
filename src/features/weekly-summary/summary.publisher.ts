import TelegramBot from 'node-telegram-bot-api';
import { mikaService } from '../../services/mika.service';
import { redisService } from '../../services/redis.service';
import { logger } from '../../utils/logger';
import { escapeHtml } from '../../utils/html';
import { pushWeekly } from '../push/push.hooks';
import { buildWeeklyText, fallbackQuip, type WeeklySummary } from './summary';
import { collectWeeklySummary } from './summary.service';

const LOCK_KEY = 'lock:weekly_summary';
const LOCK_TTL_S = 600;

async function quip(s: WeeklySummary): Promise<string> {
  try {
    const r = await mikaService.response(
      `Balanço da semana do Mestre: ${s.workouts} treinos em ${s.days} dias (semana anterior: ${s.workoutsPrev}), ` +
      `água média ${Math.round(s.avgWaterMl)}ml. Uma frase curta, sarcástica e amiga, sem sermão.`
    );
    return r.message;
  } catch (e) {
    logger.warn('Mika indisponível para o resumo semanal; usando frase de reserva', { erro: String(e) });
    return fallbackQuip(s);
  }
}

/** Domingo 20:00: card com os números da semana no Telegram e push com atalho para o Progresso. */
export async function sendWeeklySummary(bot: TelegramBot): Promise<void> {
  const chatId = process.env.CHAT_ID ? Number(process.env.CHAT_ID) : null;
  const userId = Number(process.env.USER_ID || process.env.CHAT_ID) || null;
  if (!chatId || !userId) {
    logger.error('❌ CHAT_ID/USER_ID não definidos — resumo semanal não enviado.');
    return;
  }
  if (redisService.isConnected() && (await redisService.get(LOCK_KEY))) return;
  try {
    if (redisService.isConnected()) await redisService.set(LOCK_KEY, 'locked', LOCK_TTL_S);
    const summary = await collectWeeklySummary(userId);
    void pushWeekly(userId, summary.workouts, summary.days);
    const text = `${buildWeeklyText(summary)}\n\n${escapeHtml(await quip(summary))}`;
    await bot.sendMessage(chatId, text, { parse_mode: 'HTML' });
    logger.info(`📊 Resumo semanal enviado para chat=${chatId}`);
  } catch (e) {
    logger.error('❌ Erro ao enviar o resumo semanal:', e);
  } finally {
    if (redisService.isConnected()) await redisService.del(LOCK_KEY);
  }
}
