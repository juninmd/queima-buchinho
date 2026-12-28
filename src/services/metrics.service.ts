import { query } from '../config/database';
import { getBrasiliaDateString } from '../utils/time';
import { redisService } from './redis.service';
import { logger } from '../utils/logger';
import { DatabaseError, toError, type ReadOptions } from '../utils/errors';

export type MetricType = 'water' | 'weight' | 'steps' | 'sleep' | 'height' | 'muscle_mass' | 'body_fat';

export interface DailySummary {
    water: number;
    weight: number | null;
    height: number | null;
    muscle_mass: number | null;
    body_fat: number | null;
}

interface WeekMetrics { water: number; weight: number; }
export interface WeeklySummary {
    current: { metrics: WeekMetrics; workouts: number };
    previous: { metrics: WeekMetrics; workouts: number };
}

export class MetricsService {
    /** Retorna o id da linha gravada (usado pelo "Desfazer"), ou null se falhou. */
    public async logMetric(userId: number, type: MetricType, value: number, unit?: string): Promise<number | null> {
        try {
            const today = getBrasiliaDateString();
            const { rows } = await query<{ id: number }>(
                `INSERT INTO user_metrics (user_id, type, value, unit, brasilia_date)
                 VALUES ($1, $2, $3, $4, $5) RETURNING id`,
                [userId, type, value, unit ?? null, today]
            );
            logger.info(`📊 Métrica registrada: user=${userId} tipo=${type} valor=${value}${unit ?? ''}`);
            return rows[0]?.id ?? null;
        } catch (e) {
            logger.error('Erro ao salvar métrica:', new DatabaseError(toError(e).message));
            return null;
        }
    }

    /** Apaga um registro só se pertencer ao usuário: callback_data pode ser forjado. */
    public async deleteMetric(userId: number, metricId: number): Promise<boolean> {
        try {
            const { rowCount } = await query(
                'DELETE FROM user_metrics WHERE id = $1 AND user_id = $2', [metricId, userId]
            );
            return (rowCount ?? 0) > 0;
        } catch (e) {
            logger.error('Erro ao apagar métrica:', new DatabaseError(toError(e).message));
            return false;
        }
    }

    public async getTodaySum(userId: number, type: MetricType, { strict = false }: ReadOptions = {}): Promise<number> {
        try {
            const today = getBrasiliaDateString();
            const { rows } = await query(
                `SELECT SUM(value) as total 
                 FROM user_metrics 
                 WHERE user_id = $1 AND type = $2 AND brasilia_date = $3`,
                [userId, type, today]
            );
            return parseFloat(rows[0].total) || 0;
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error(`Erro ao buscar soma de ${type}:`, error);
            if (strict) throw error;
            return 0;
        }
    }

    /** Último valor gravado hoje (ex.: passos acumulados, onde somar registros duplicaria). */
    public async getTodayLatest(userId: number, type: MetricType, { strict = false }: ReadOptions = {}): Promise<number> {
        try {
            const { rows } = await query(
                `SELECT value FROM user_metrics
                 WHERE user_id = $1 AND type = $2 AND brasilia_date = $3
                 ORDER BY created_at DESC LIMIT 1`,
                [userId, type, getBrasiliaDateString()]
            );
            return rows[0] ? parseFloat(rows[0].value) : 0;
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error(`Erro ao buscar último valor de hoje de ${type}:`, error);
            if (strict) throw error;
            return 0;
        }
    }

    public async getLatestValue(userId: number, type: MetricType, { strict = false }: ReadOptions = {}): Promise<number | null> {
        try {
            const { rows } = await query(
                `SELECT value FROM user_metrics 
                 WHERE user_id = $1 AND type = $2 
                 ORDER BY created_at DESC LIMIT 1`,
                [userId, type]
            );
            return rows[0] ? parseFloat(rows[0].value) : null;
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error(`Erro ao buscar último valor de ${type}:`, error);
            if (strict) throw error;
            return null;
        }
    }

    public async getDailySummary(userId: number, { strict = false }: ReadOptions = {}): Promise<DailySummary | null> {
        try {
            const today = getBrasiliaDateString();
            // Peso é um valor pontual: vale o ÚLTIMO do dia. Somar (/peso 80 duas vezes = 160kg)
            // corrompia o relatório, a auditoria da Mika e o dashboard.
            const { rows } = await query<{ type: string; total: string }>(
                `SELECT type,
                        CASE WHEN type = 'weight'
                             THEN (array_agg(value ORDER BY created_at DESC))[1]
                             ELSE SUM(value) END as total
                 FROM user_metrics
                 WHERE user_id = $1 AND brasilia_date = $2
                 GROUP BY type`,
                [userId, today]
            );

            const metrics: Record<string, number> = {};
            rows.forEach((r) => { metrics[r.type] = parseFloat(r.total); });

            const [height, muscle, fat] = await Promise.all([
                this.getLatestValue(userId, 'height', { strict }),
                this.getLatestValue(userId, 'muscle_mass', { strict }),
                this.getLatestValue(userId, 'body_fat', { strict })
            ]);

            return {
                water: metrics['water'] ?? 0,
                weight: metrics['weight'] ?? null,
                height,
                muscle_mass: muscle,
                body_fat: fat
            };
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao gerar resumo diário:', error);
            if (strict) throw error;
            return null;
        }
    }

    public async getLastWeight(userId: number, options?: ReadOptions): Promise<number | null> {
        return this.getLatestValue(userId, 'weight', options);
    }
    
    public async getWeightDiffFromStart(userId: number, { strict = false }: ReadOptions = {}): Promise<number> {
        try {
            // Primeiro e último peso direto no banco: antes trazia todas as linhas só para ler as pontas.
            const { rows } = await query<{ first: string | null; last: string | null; n: string }>(
                `SELECT (SELECT value FROM user_metrics WHERE user_id = $1 AND type = 'weight'
                         ORDER BY created_at ASC LIMIT 1) AS first,
                        (SELECT value FROM user_metrics WHERE user_id = $1 AND type = 'weight'
                         ORDER BY created_at DESC LIMIT 1) AS last,
                        (SELECT COUNT(*) FROM user_metrics WHERE user_id = $1 AND type = 'weight') AS n`,
                [userId]
            );
            const r = rows[0];
            if (!r || r.first == null || r.last == null || parseInt(r.n) < 2) return 0;
            const firstWeight = parseFloat(r.first);
            const lastWeight = parseFloat(r.last);
            return lastWeight - firstWeight;
        } catch (e) {
            const error = new DatabaseError(toError(e).message);
            logger.error('Erro ao calcular diferença de peso:', error);
            if (strict) throw error;
            return 0;
        }
    }

    public async getWeeklySummary(userId: number): Promise<WeeklySummary | null> {
        const cacheKey = `weekly_summary:${userId}`;
        const cached = await redisService.get(cacheKey);
        if (cached) {
            try { return JSON.parse(cached) as WeeklySummary; } catch { /* fall through */ }
        }

        try {
            // Semana em Brasília (o Postgres roda em UTC) e comparação sem CAST na coluna,
            // para usar o índice. user_metrics.brasilia_date é VARCHAR ISO; workout_logs é DATE.
            const brNow = "(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date";
            const weekStart = `date_trunc('week', ${brNow})`;
            const prevWeekStart = `date_trunc('week', ${brNow} - INTERVAL '1 week')`;
            const iso = (d: string) => `to_char(${d}, 'YYYY-MM-DD')`;
            const queries = {
                currentMetrics: `
                    SELECT type, SUM(value) as total
                    FROM user_metrics
                    WHERE user_id = $1 AND brasilia_date >= ${iso(weekStart)}
                    GROUP BY type`,
                previousMetrics: `
                    SELECT type, SUM(value) as total
                    FROM user_metrics
                    WHERE user_id = $1
                      AND brasilia_date >= ${iso(prevWeekStart)}
                      AND brasilia_date < ${iso(weekStart)}
                    GROUP BY type`,
                currentWorkouts: `
                    SELECT COUNT(*) as total
                    FROM workout_logs
                    WHERE user_id = $1 AND trained = true AND brasilia_date >= ${weekStart}`,
                previousWorkouts: `
                    SELECT COUNT(*) as total
                    FROM workout_logs
                    WHERE user_id = $1 AND trained = true
                      AND brasilia_date >= ${prevWeekStart}
                      AND brasilia_date < ${weekStart}`
            };

            type MetricRow = { type: string; total: string };
            type CountRow = { total: string };
            const [currMet, prevMet, currWork, prevWork] = await Promise.all([
                query<MetricRow>(queries.currentMetrics, [userId]),
                query<MetricRow>(queries.previousMetrics, [userId]),
                query<CountRow>(queries.currentWorkouts, [userId]),
                query<CountRow>(queries.previousWorkouts, [userId])
            ]);

            const mapMetrics = (rows: MetricRow[]): WeekMetrics => {
                const map: WeekMetrics = { water: 0, weight: 0 };
                rows.forEach(r => {
                    if (r.type === 'water') map.water = parseFloat(r.total);
                    if (r.type === 'weight') map.weight = parseFloat(r.total);
                });
                return map;
            };

            const result: WeeklySummary = {
                current: {
                    metrics: mapMetrics(currMet.rows),
                    workouts: parseInt(currWork.rows[0].total) || 0
                },
                previous: {
                    metrics: mapMetrics(prevMet.rows),
                    workouts: parseInt(prevWork.rows[0].total) || 0
                }
            };

            await redisService.set(cacheKey, JSON.stringify(result), 300);
            return result;
        } catch (e) {
            logger.error('Erro ao gerar resumo semanal:', new DatabaseError(toError(e).message));
            return null;
        }
    }
}

export const metricsService = new MetricsService();
