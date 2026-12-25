import TelegramBot from 'node-telegram-bot-api';
import type { InlineKeyboardButton } from 'node-telegram-bot-api';
import type { SendMessageOptions } from '../types/telegram';
import { workoutService } from './workout.service';
import { readDailyData, RETRY_DELAYS_MS, type DailyData } from './daily-data';
import { habitsService } from './habits.service';
import { metricsService } from './metrics.service';
import { ollamaService } from './ollama.service';
import { memeService } from './meme.service';
import { mikaService } from './mika.service';
import { redisService } from './redis.service';
import { ttsService } from './tts.service';
import { myInstantsService } from './myinstants.service';
import { mediaService, MediaCategory } from './media.service';
import { DIET_PLAN } from '../config/diet';
import { HABIT_MAP, HABITS, getProgressBar } from '../config/habits';
import { prefsService } from '../features/prefs/prefs.service';
import { isAwakeAt, waterWindow } from '../features/prefs/prefs';
import { getBrasiliaDayName, isTodayBirthday } from '../utils/time';
import { sendBirthdayCelebration } from './birthday.service';
import { logger } from '../utils/logger';
import { MenuController } from '../controllers/menu.controller';
import { escapeHtml } from '../utils/html';
import { sendGifMessage } from '../utils/telegram';
import { sendDailyDashboard } from '../features/daily-dashboard/dashboard.publisher';
import { isMikaVideoEnabled, sendMikaVideo } from '../features/mika-video/mika-video.publisher';
import { getBrasiliaHour, isBehindWaterPace } from '../features/reminders/water-pace';
import { pushClosing, pushMeal, pushWater } from '../features/push/push.hooks';

const buildTrainButton = (trained: boolean): InlineKeyboardButton =>
    ({ text: trained ? '🏋️‍♂️ Treino feito! ✅' : '🏋️‍♂️ Já treinei?', callback_data: 'mark_trained' });
const buildCardioButton = (done: boolean): InlineKeyboardButton =>
    ({ text: done ? '🏃 Cárdio feito! ✅' : '🏃 Fiz cárdio?', callback_data: 'mark_cardio' });
const WATER_ROW: InlineKeyboardButton[] = [
    { text: '🥛 +250ml', callback_data: 'add_water_250' },
    { text: '🥤 +500ml', callback_data: 'add_water_500' }
];

const DATA_UNAVAILABLE_MSG = '🌙 Não consegui ler seus dados de hoje, Mestre. Nem eu sou cruel a ponto de dar nota no chute: ' +
    'manda /relatorio daqui a pouco.';

export class SchedulerService {
    private bot: TelegramBot;
    private readonly retryDelaysMs = RETRY_DELAYS_MS;
    private readonly memoryLocks = new Map<string, ReturnType<typeof setTimeout>>();
    constructor(bot: TelegramBot) { this.bot = bot; }

    private async withLock(lockKey: string, task: () => Promise<void>, ttlSeconds = 600) {
        if (redisService.isConnected()) {
            // SET NX atômico: dois processos (bot + cron) não podem passar do GET antes do SET.
            const acquired = await redisService.setIfAbsent(lockKey, 'locked', ttlSeconds);
            if (!acquired) {
                logger.warn(`[Scheduler] Job ${lockKey} já está em execução (Redis). Pulando.`);
                return;
            }
            try {
                await task();
            } catch (error) {
                logger.error(`[Scheduler] Erro ao executar ${lockKey}:`, error);
            } finally {
                await redisService.del(lockKey);
            }
        } else {
            if (this.memoryLocks.has(lockKey)) {
                logger.warn(`[Scheduler] Job ${lockKey} já está em execução (memória). Pulando.`);
                return;
            }
            const timer = setTimeout(() => this.memoryLocks.delete(lockKey), ttlSeconds * 1000);
            this.memoryLocks.set(lockKey, timer);
            try {
                await task();
            } catch (error) {
                logger.error(`[Scheduler] Erro ao executar ${lockKey}:`, error);
            } finally {
                clearTimeout(this.memoryLocks.get(lockKey));
                this.memoryLocks.delete(lockKey);
            }
        }
    }

    /**
     * Monta os botões de treino/cárdio refletindo o status REAL do dia.
     * Evita exibir o ✅ de concluído sem o Mestre ter marcado a atividade.
     */
    private async getActionButtons(userId: number): Promise<{ train: InlineKeyboardButton; cardio: InlineKeyboardButton }> {
        let trained = false;
        let cardioDone = false;
        try {
            const check = await workoutService.checkDailyMessages(this.bot, userId);
            trained = check?.trained ?? false;
            const status = await habitsService.getStatus(userId);
            cardioDone = !!(status && status['cardio']);
        } catch (e) {
            logger.error('[Scheduler] Erro ao montar botões de ação:', e);
        }
        return { train: buildTrainButton(trained), cardio: buildCardioButton(cardioDone) };
    }

    /**
     * Busca um GIF da categoria (Giphy + fallback local). Nunca lança: se não houver
     * mídia disponível, retorna null e o card segue só com texto/áudio.
     */
    private async getCardGif(category: MediaCategory): Promise<string | null> {
        try {
            return await mediaService.getRandomGif(category);
        } catch (e) {
            logger.error('[Scheduler] Erro ao buscar GIF do card:', e);
            return null;
        }
    }

    private getChatId(): number | null {
        const chatIdStr = process.env.CHAT_ID;
        if (!chatIdStr) {
            logger.error('❌ CHAT_ID não definido.');
            return null;
        }
        return Number(chatIdStr);
    }

    /**
     * ID dono dos dados (hábitos/água/treino). Os handlers interativos gravam sob
     * `query.from.id` (id PESSOAL do Mestre). Em grupo, esse id ≠ `CHAT_ID` (id do grupo),
     * então o cron precisa ler/gravar sob o mesmo id pessoal — senão lê vazio (0/12).
     * Fallback p/ CHAT_ID mantém o comportamento em chat privado (onde from.id == chat.id).
     */
    private getUserId(): number | null {
        const userIdStr = process.env.USER_ID || process.env.CHAT_ID;
        if (!userIdStr) {
            logger.error('❌ USER_ID/CHAT_ID não definido.');
            return null;
        }
        return Number(userIdStr);
    }

    /**
     * Envia um aviso da Mika apenas como TEXTO. Áudio (voz TTS + efeito MyInstants)
     * fica reservado exclusivamente ao relatório final, para evitar poluição sonora.
     */
    private async sendNotice(chatId: number, response: { message: string }, options?: SendMessageOptions) {
        await this.bot.sendMessage(chatId, response.message, options);
    }

    /**
     * Envia apenas o áudio da fala da Mika (voz TTS + efeito MyInstants), sem
     * repetir o texto. Usado quando o texto já vai embutido numa mensagem
     * formatada (ficha/descanso) mas precisa SEMPRE vir acompanhado de áudio.
     * Com `video`, a fala vai como vídeo da Mika (se disponível); qualquer falha cai na voz.
     */
    private async sendMikaVoice(chatId: number, response: { message: string; audioSearchTerm?: string }, video = false) {
        const asVideo = video && isMikaVideoEnabled();
        const deliver = async () => {
            try {
                const audioPath = await ttsService.generateMikaAudio(response.message);
                if (audioPath) {
                    const sentVideo = asVideo && await sendMikaVideo(this.bot, chatId, audioPath);
                    if (!sentVideo) await this.bot.sendVoice(chatId, audioPath).catch(() => {});
                    await ttsService.cleanup(audioPath);
                }
            } catch (e) {
                logger.error('[Scheduler] Erro ao enviar voz da Mika:', e);
            }
            if (response.audioSearchTerm) {
                try {
                    const instant = await myInstantsService.getBestMatchAudio(response.audioSearchTerm);
                    if (instant?.audioUrl) {
                        await this.bot.sendAudio(chatId, instant.audioUrl, { caption: `🎶 ${instant.title}` });
                    }
                } catch (err) {
                    logger.error('[Scheduler] Erro ao enviar áudio do MyInstants:', err);
                }
            }
        };
        // O render leva minutos: roda solto para não segurar o lock do job (TTL de 10 min).
        if (asVideo) void deliver();
        else await deliver();
    }

    public async runDailyCheck() {
        await this.withLock('lock:daily_check', async () => {
            logger.info('⏰ Executando verificação diária...');
            const chatId = this.getChatId();
            const userId = this.getUserId();
            if (!chatId || !userId) return;

            const { trained } = await workoutService.checkDailyMessages(this.bot, userId);

            if (trained) {
                logger.info('✅ Usuário treinou hoje!');
                await sendGifMessage(this.bot, chatId, await this.getCardGif('celebration'));
                await this.sendNotice(chatId, await memeService.getCongratsMessage());
                return;
            }

            logger.info('❌ Usuário não treinou hoje.');
            // A falha já está no log; a cobrança sai mesmo assim.
            try { await workoutService.logWorkout(userId, false); } catch { /* registrada em logWorkout */ }
            const roast = await memeService.getRoastMessage();
            const { train, cardio } = await this.getActionButtons(userId);
            await sendGifMessage(this.bot, chatId, await this.getCardGif('roast'));
            await this.sendNotice(chatId, roast, { reply_markup: { inline_keyboard: [[train, cardio]] } });
        });
    }
    public async sendGoodMorning() {
        await this.withLock('lock:good_morning', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            const dayName = getBrasiliaDayName();
            logger.info(`☀️ Enviando bom dia de ${dayName}...`);

            // Um card só pela manhã: saudação + cardápio + fala da Mika + menu (antes eram 3 envios).
            const mika = await memeService.getMorningReminder(dayName);
            const extra = `${this.buildDietBlock(dayName)}

<i>${escapeHtml(mika.message)}</i>`;
            await sendGifMessage(this.bot, chatId, await this.getCardGif('morning'));
            const menu = new MenuController(this.bot);
            // Dados pelo id pessoal (USER_ID): em grupo, chatId é o id do grupo e leria 0/12.
            await menu.sendGoodMorningMenu(chatId, this.getUserId() ?? chatId, extra);
        });
    }

    public async sendMorningReminder() {
        await this.withLock('lock:morning_reminder', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            const dayName = getBrasiliaDayName();

            logger.info(`⏰ Enviando lembrete matinal de ${dayName}...`);
             const msg = this.buildDietBlock(dayName);

             const userId = this.getUserId() ?? chatId;
             const { train, cardio } = await this.getActionButtons(userId);
             const options: SendMessageOptions = {
                 parse_mode: 'HTML',
                 reply_markup: {
                     inline_keyboard: [
                         [
                             { text: '🍳 Café', callback_data: 'meal_done_cafe' },
                             { text: '🍽️ Almoço', callback_data: 'meal_done_almoco' },
                             { text: '🌙 Jantar', callback_data: 'meal_done_jantar' }
                         ],
                         [train, cardio],
                         [{ text: '📱 Abrir Menu Principal', callback_data: 'refresh_menu' }]
                     ]
                 }
             };

             await this.bot.sendMessage(chatId, msg, options);
             await this.sendNotice(chatId, await memeService.getMorningReminder(dayName));
        });
    }

    /** Lembrete fora da janela acordar–dormir da pessoa fica em silêncio. */
    private async isAwake(userId: number): Promise<boolean> {
        const awake = isAwakeAt(await prefsService.get(userId), getBrasiliaHour());
        if (!awake) logger.info('😴 Fora da janela acordar–dormir. Lembrete pulado.');
        return awake;
    }

    public async sendConditionalReminder() {
        await this.withLock('lock:conditional_reminder', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            logger.info('⏰ Verificando treino para cobrança...');
            const userId = this.getUserId() ?? chatId;
            if (!(await this.isAwake(userId))) return;
            try {
                const { trained } = await workoutService.checkDailyMessages(this.bot, userId);
                if (!trained) {
                    const hour = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit' });
                    logger.info(`❌ Usuário não treinou. Enviando cobrança das ${hour}:00...`);
                    const roast = await memeService.getConditionalReminder(`${hour}:00`);
                    const { train, cardio } = await this.getActionButtons(userId);
                    await sendGifMessage(this.bot, chatId, await this.getCardGif('roast'));
                    await this.sendNotice(chatId, roast, { reply_markup: { inline_keyboard: [[train, cardio]] } });
                } else {
                    logger.info('✅ Usuário já treinou hoje. Pulando cobrança.');
                }
            } catch (error) {
                logger.error('❌ Erro ao verificar treino na cobrança:', error);
            }
        });
    }

    public async sendWaterReminder() {
        await this.withLock('lock:water_reminder', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            const userId = this.getUserId() ?? chatId;
            const prefs = await prefsService.get(userId);
            if (!isAwakeAt(prefs, getBrasiliaHour())) return;
            const { start, end } = waterWindow(prefs);
            // Sem banco não dá para saber quanto já bebeu: silêncio em vez de cobrar como se fosse 0 ml.
            const water = await metricsService.getTodaySum(userId, 'water', { strict: true }).catch(() => null);
            if (water === null) {
                logger.warn('💧 Água de hoje indisponível. Lembrete pulado.');
                return;
            }
            if (!isBehindWaterPace(water, getBrasiliaHour(), prefs.waterGoalMl, start, end)) {
                logger.info(`💧 Água em dia (${water}ml). Lembrete pulado.`);
                return;
            }

            logger.info('💧 Enviando lembrete de água...');
            void pushWater(userId, water, prefs.waterGoalMl);
            const options: SendMessageOptions = {
                reply_markup: { inline_keyboard: [WATER_ROW, [{ text: '🍼 +1L', callback_data: 'add_water_1000' }]] }
            };
            const reminder = await memeService.getWaterReminder();
            await this.sendNotice(chatId, reminder, options);
        });
    }

    public async sendFoodReminder(meal: 'cafe' | 'almoco' | 'cafe_tarde' | 'jantar') {
        await this.withLock(`lock:food_reminder_${meal}`, async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            if (!(await this.isAwake(this.getUserId() ?? chatId))) return;
            const status = await habitsService.getStatus(this.getUserId() ?? chatId, { strict: true }).catch(() => null);
            if (!status) {
                logger.warn(`🍽️ Hábitos de hoje indisponíveis. Lembrete de ${meal} pulado.`);
                return;
            }
            if (status[meal]) {
                logger.info(`🍽️ ${meal} já marcado hoje. Lembrete pulado.`);
                return;
            }

            void pushMeal(this.getUserId() ?? chatId, meal);
            const habit = HABIT_MAP.get(meal);
            const mealNames: Record<typeof meal, string> = {
                cafe: 'café da manhã', almoco: 'almoço', cafe_tarde: 'café da tarde', jantar: 'jantar'
            };
            const mealName = mealNames[meal];
            const dayName = getBrasiliaDayName();
            const diet = DIET_PLAN[dayName] || DIET_PLAN['segunda-feira'];
            const mealDescription = diet[meal];

            logger.info(`🍽️ Enviando lembrete de ${meal}...`);
            const { train, cardio } = await this.getActionButtons(this.getUserId() ?? chatId);
            const options: SendMessageOptions = {
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: `✅ Já comi!`, callback_data: `meal_done_${meal}` }],
                        [train, cardio],
                        WATER_ROW
                    ]
                }
            };

            const reminder = await memeService.getFoodReminder(meal);
            reminder.message = `${reminder.message}\n\n` +
                               `${habit?.emoji ?? '🍴'} <b>Hora do ${mealName}, Mestre</b>\n` +
                               `No prato de hoje:\n${escapeHtml(mealDescription)}`;

            await this.sendNotice(chatId, reminder, options);
        });
    }

    public async sendHabitsCheckReminder() {
        await this.withLock('lock:habits_check', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;

            logger.info('📋 Enviando verificação de hábitos do dia...');
            const userId = this.getUserId() ?? chatId;
            if (!(await this.isAwake(userId))) return;
            try {
                const uncompleted = await habitsService.getUncompletedHabits(userId);
                if (uncompleted.length === 0) {
                    const allDone = await mikaService.response('O Mestre completou todos os habitos do dia. Elogie de forma curta e genuina.');
                    await sendGifMessage(this.bot, chatId, await this.getCardGif('celebration'));
                    await this.sendNotice(chatId, allDone);
                    return;
                }

                const labels = uncompleted.map(key => {
                    const h = HABIT_MAP.get(key);
                    return h ? `${h.emoji} ${h.label}` : key;
                });

                const response = await mikaService.response(
                    `Habitos ainda nao feitos hoje: ${labels.join(', ')}. Cobra de forma amigavel mas direta, sem sermao.`
                );

                const keyboard = uncompleted.slice(0, 4).reduce<InlineKeyboardButton[][]>((rows, key, i) => {
                    const h = HABIT_MAP.get(key);
                    const btn = { text: `${h?.emoji || '✅'} ${h?.label || key}`, callback_data: `habit_${key}` };
                    i % 2 === 0 ? rows.push([btn]) : rows[rows.length - 1].push(btn);
                    return rows;
                }, []);

                await this.sendNotice(chatId, response, { reply_markup: { inline_keyboard: keyboard } });
            } catch (error) {
                logger.error('❌ Erro ao enviar verificação de hábitos:', error);
            }
        });
    }

    public async sendDailyReport(targetChatId?: number, targetUserId?: number) {
        const chatId = targetChatId || this.getChatId();
        // Dados sempre pelo id pessoal do Mestre (USER_ID); entrega pelo chat de origem.
        const userId = targetUserId || this.getUserId();
        if (!chatId || !userId) return;

        await this.withLock(`lock:daily_report_${chatId}`, async () => {

            logger.info('🌙 Gerando relatório de fim de dia...');

            let day: DailyData;
            try {
                day = await readDailyData(this.bot, userId, this.retryDelaysMs);
            } catch (error) {
                logger.error('❌ Fechamento cancelado, dados do dia indisponíveis:', error);
                await this.bot.sendMessage(chatId, DATA_UNAVAILABLE_MSG);
                return;
            }
            const { status, water, streak, trained } = day;
            const { waterGoalMl } = await prefsService.get(userId);

            // Fonte única de verdade: reconcilia workout_logs (trained) com daily_habits.
            // Tudo que é exibido (checklist, linha "Treino", nota) usa o MESMO valor.
            const reportStatus: Record<string, boolean> = { ...status, treino: trained || !!status['treino'] };
            const treinoDone = reportStatus['treino'];
            const cardioDone = !!reportStatus['cardio'];
            const total = HABITS.length;
            const completed = HABITS.filter(h => reportStatus[h.key]).length;
            const waterRatio = Math.min(water / waterGoalMl, 1);

            // Nota 0–10: hábitos (até 6) + treino (2) + água (até 2)
            const nota = Math.max(0, Math.min(10, Math.round(
                (completed / total) * 6 + (treinoDone ? 2 : 0) + waterRatio * 2
            )));
            const notaEmoji = nota >= 8 ? '🏆' : nota >= 5 ? '👍' : '😬';
            void pushClosing(userId, completed, total, nota);

            const dayName = getBrasiliaDayName();
            let msg = `🌙 <b>Fechamento do dia — ${dayName}</b>\n`;
            msg += `Olha como foi seu ${dayName}, Mestre:\n\n`;
            for (const h of HABITS) {
                msg += `${reportStatus[h.key] ? '✅' : '⬜'} ${h.emoji} ${escapeHtml(h.label)}\n`;
            }
            msg += `\n`;
            msg += `📊 <b>Hábitos:</b> ${completed}/${total}\n`;
            msg += `<code>${getProgressBar(completed, total)}</code>\n`;
            msg += `💧 <b>Água:</b> ${water}ml / ${waterGoalMl}ml\n`;
            msg += `💪 <b>Treino:</b> ${treinoDone ? 'Feito ✅' : 'Ficou pra amanhã ❌'}\n`;
            msg += `🏃 <b>Cárdio:</b> ${cardioDone ? 'Feito ✅' : 'Ficou pra amanhã ❌'}\n`;
            if (streak > 0) msg += `🔥 <b>Sequência:</b> ${streak} dia${streak > 1 ? 's' : ''} sem parar!\n`;
            msg += `\n${notaEmoji} <b>Nota do dia:</b> ${nota}/10`;

            // Botões só do que ficou pendente: dá pra marcar direto do fechamento.
            const pending = [
                ...(treinoDone ? [] : [buildTrainButton(false)]),
                ...(cardioDone ? [] : [buildCardioButton(false)]),
            ];
            await this.bot.sendMessage(chatId, msg, {
                parse_mode: 'HTML',
                ...(pending.length ? { reply_markup: { inline_keyboard: [pending] } } : {}),
            });
            await sendDailyDashboard(this.bot, chatId, userId, {
                dayName, habitsCompleted: completed, habitsTotal: total, water, waterGoal: waterGoalMl,
                trained: treinoDone, cardio: cardioDone, streak, nota,
            });

            const response = await mikaService.response(
                `Relatorio do dia do Mestre: ${completed} de ${total} habitos, treino ${treinoDone ? 'feito' : 'nao feito'}, ` +
                `cardio ${cardioDone ? 'feito' : 'nao feito'}, agua ${water}ml, nota ${nota} de 10. ` +
                `Comente curto e sarcastico sobre a nota, no tom da Mika.`
            );
            await this.sendMikaVoice(chatId, response, true);
        });
    }

    private buildDietBlock(dayName: string): string {
        const diet = DIET_PLAN[dayName] || DIET_PLAN['segunda-feira'];
        return `🍴 <b>Cardápio de hoje</b>
` +
            `🍳 <b>Café</b> — ${escapeHtml(diet.cafe)}
` +
            `🍽️ <b>Almoço</b> — ${escapeHtml(diet.almoco)}
` +
            `🌙 <b>Jantar</b> — ${escapeHtml(diet.jantar)}`;
    }

    /**
     * Fecha o dia em silêncio: grava "não treinou" sem mensagem. A cobrança já saiu no
     * fechamento das 21:30, que substituiu a verificação das 22:30 e a auditoria das 22:00.
     */
    public async closeDay() {
        await this.withLock('lock:close_day', async () => {
            const userId = this.getUserId();
            if (!userId) return;
            const { trained } = await workoutService.checkDailyMessages(this.bot, userId);
            if (!trained) await workoutService.logWorkout(userId, false);
        });
    }

    public async sendBirthdayIfToday() {
        if (!isTodayBirthday()) return;
        await this.withLock('lock:birthday', async () => {
            const chatId = this.getChatId();
            if (!chatId) return;
            logger.info('🎂 [Scheduler] Hoje é aniversário! Disparando celebração...');
            await sendBirthdayCelebration(this.bot, chatId);
        });
    }

    public async runDailyMikaAudit() {
        await this.withLock('lock:daily_mika_audit', async () => {
            const chatId = this.getChatId();
            const userId = this.getUserId();
            if (!chatId || !userId) return;

            logger.info('🎙️ Iniciando auditoria diária da Mika...');
            try {
                // 1. Coletar dados do dia
                const [{ trained }, summary, streak, habitsCount] = await Promise.all([
                    workoutService.checkDailyMessages(this.bot, userId),
                    metricsService.getDailySummary(userId),
                    workoutService.getStreak(userId),
                    habitsService.getCompletedCount(userId),
                ]);

                const auditContext = {
                    trained,
                    ...summary,
                    streak,
                    habitsCompleted: habitsCount.completed,
                    habitsTotal: habitsCount.total,
                };

                // 2. Gerar resposta da Mika
                const response = await ollamaService.getDailyAuditResponse(auditContext);
                if (!response) {
                    throw new Error('Mika LLM response unavailable');
                }

                // Aviso: só texto. Áudio fica reservado ao relatório final.
                await this.bot.sendMessage(chatId, `🗒️ <b>Auditoria do Dia - Mika</b>\n\n${escapeHtml(response.message)}`, { parse_mode: 'HTML' });

                logger.info('✅ Auditoria diária enviada com sucesso!');
            } catch (error) {
                logger.error('❌ Erro na auditoria diária:', error);
            }
        });
    }
}

