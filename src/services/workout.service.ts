import TelegramBot from 'node-telegram-bot-api';
import type { Message } from 'node-telegram-bot-api';
import { getBrasiliaDateString } from '../utils/time';
import { query } from '../config/database';
import { logger } from '../utils/logger';
import { DatabaseError, toError, type ReadOptions } from '../utils/errors';
import { pauseService } from '../features/pause/pause.service';

export class WorkoutService {
    public async checkDailyMessages(_bot: TelegramBot, targetChatId?: number): Promise<{ trained: boolean; message?: Message }> {
        try {
            const today = getBrasiliaDateString();
            return { trained: await this.hasWorkoutToday(targetChatId ?? 0, today) };
        } catch (e) {
            // Unknown is not "did not train": callers must not roast or log a miss on a DB failure.
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao verificar treino:', error);
            throw error;
        }
    }

    public async hasLoggedToday(userId: number): Promise<boolean> {
        const today = getBrasiliaDateString();
        const { rows } = await query(
            'SELECT 1 FROM workout_logs WHERE user_id = $1 AND brasilia_date = $2 AND trained = true LIMIT 1',
            [userId, today]
        );
        return rows.length > 0;
    }

    private async hasWorkoutToday(id: number, date: string): Promise<boolean> {
        if (id < 0) {
            const { rows } = await query(
                'SELECT 1 FROM workout_logs WHERE brasilia_date = $1 AND trained = true LIMIT 1',
                [date]
            );
            return rows.length > 0;
        }

        const { rows } = await query(
            'SELECT 1 FROM workout_logs WHERE user_id = $1 AND brasilia_date = $2 AND trained = true LIMIT 1',
            [id, date]
        );
        return rows.length > 0;
    }

    /** Lança se o banco falhar: quem chama não pode confirmar um treino que não foi gravado. */
    public async logWorkout(userId: number, trained: boolean, userMessage?: string): Promise<void> {
        try {
            const today = getBrasiliaDateString();
            // "true vence": um treino confirmado (true) sempre sobrescreve um registro
            // anterior false (ex: a cobrança das 22h marca false antes do Mestre treinar).
            // Assim "fiz treino" SEMPRE persiste e a streak conta certo.
            await query(
                `INSERT INTO workout_logs (user_id, brasilia_date, trained, user_message)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (user_id, brasilia_date)
                 DO UPDATE SET
                   trained = workout_logs.trained OR EXCLUDED.trained,
                   user_message = COALESCE(EXCLUDED.user_message, workout_logs.user_message)`,
                [userId, today, trained, userMessage ?? null]
            );
            logger.info(`Treino registrado: user=${userId} data=${today} trained=${trained}`);
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao salvar treino:', error);
            throw error;
        }
    }

    public async resetWorkout(userId: number): Promise<void> {
        try {
            const today = getBrasiliaDateString();
            await query(
                'DELETE FROM workout_logs WHERE user_id = $1 AND brasilia_date = $2',
                [userId, today]
            );
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao resetar treino:', error);
            throw error;
        }
    }

    public async getStreak(userId: number, { strict = false }: ReadOptions = {}): Promise<number> {
        try {
            const { rows } = await query(
                `SELECT brasilia_date FROM workout_logs
                 WHERE user_id = $1 AND trained = true
                 ORDER BY brasilia_date DESC`,
                [userId]
            );
            if (rows.length === 0) return 0;

            const toDateStr = (v: unknown): string => typeof v === 'string' ? v : (v as Date).toISOString().slice(0, 10);
            const prevDay = (date: string): string => {
                const d = new Date(date + 'T12:00:00-03:00');
                d.setDate(d.getDate() - 1);
                return d.toISOString().slice(0, 10);
            };

            let streak = 0;
            const today = getBrasiliaDateString();
            const trainedDays = new Set(rows.map(r => toDateStr(r.brasilia_date)));
            // Dia pausado (/pausar) não conta nem quebra: a sequência atravessa a pausa.
            const paused = await pauseService.pausedDates(userId).catch(() => new Set<string>());
            // Sem treino registrado hoje, a sequência de ontem continua viva (só quebra ao
            // virar o dia sem treinar). Antes, o /menu das 6h mostrava streak 0 mesmo após
            // 10 dias seguidos, porque exigia o treino de HOJE como primeiro elo.
            let expected = trainedDays.has(today) ? today : prevDay(today);

            // Cada passo consome um dia treinado ou pausado: limite = total de ambos.
            for (let steps = trainedDays.size + paused.size; steps >= 0; steps--) {
                if (trainedDays.has(expected)) streak++;
                else if (!paused.has(expected)) break;
                expected = prevDay(expected);
            }
            return streak;
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao calcular streak:', error);
            if (strict) throw error;
            return 0;
        }
    }
}

export const workoutService = new WorkoutService();
