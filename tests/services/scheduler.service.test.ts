import TelegramBot from 'node-telegram-bot-api';
import { SchedulerService } from '../../src/services/scheduler.service';
import { workoutService } from '../../src/services/workout.service';
import { memeService } from '../../src/services/meme.service';
import { habitsService } from '../../src/services/habits.service';
import { metricsService } from '../../src/services/metrics.service';
import { ollamaService } from '../../src/services/ollama.service';
import { myInstantsService } from '../../src/services/myinstants.service';
import { redisService } from '../../src/services/redis.service';
import { ttsService } from '../../src/services/tts.service';
import { HABITS } from '../../src/config/habits';
import { MenuController } from '../../src/controllers/menu.controller';
import { sendGifMessage } from '../../src/utils/telegram';
import { sendDailyDashboard } from '../../src/features/daily-dashboard/dashboard.publisher';
import { isMikaVideoEnabled, sendMikaVideo } from '../../src/features/mika-video/mika-video.publisher';

jest.mock('../../src/services/workout.service');
jest.mock('../../src/services/meme.service');
jest.mock('../../src/services/habits.service');
jest.mock('../../src/services/metrics.service');
jest.mock('../../src/services/ollama.service');
jest.mock('../../src/services/mika.service', () => ({
    mikaService: { response: jest.fn().mockResolvedValue({ message: 'LLM Mika', audioSearchTerm: 'tone' }) }
}));
jest.mock('../../src/services/myinstants.service');
jest.mock('../../src/utils/telegram');
jest.mock('../../src/services/redis.service');
jest.mock('../../src/services/tts.service');
jest.mock('../../src/services/media.service');
jest.mock('../../src/features/daily-dashboard/dashboard.publisher');
jest.mock('../../src/features/mika-video/mika-video.publisher');
// Sempre acordado: os testes não podem depender da hora em que rodam.
jest.mock('../../src/features/prefs/prefs.service', () => ({
    prefsService: { get: jest.fn() },
}));
const { prefsService } = jest.requireMock('../../src/features/prefs/prefs.service');
const ALWAYS_AWAKE = { waterGoalMl: 2000, wakeHour: 0, sleepHour: 24 };

describe('SchedulerService', () => {
    let scheduler: SchedulerService;
    let mockBot: jest.Mocked<TelegramBot>;
    const chatId = 123456;

    beforeEach(() => {
        jest.clearAllMocks();
        prefsService.get.mockResolvedValue(ALWAYS_AWAKE);
        process.env.CHAT_ID = chatId.toString();
        mockBot = {
            sendMessage: jest.fn().mockResolvedValue({}),
            sendAudio: jest.fn().mockResolvedValue({}),
            sendVoice: jest.fn().mockResolvedValue({}),
        } as unknown as jest.Mocked<TelegramBot>;
        scheduler = new SchedulerService(mockBot);

        (redisService.get as jest.Mock).mockResolvedValue(null);
        (ttsService.generateMikaAudio as jest.Mock).mockResolvedValue('mock/audio/path.mp3');
    });

    afterEach(() => {
        delete process.env.CHAT_ID;
    });

    describe('getChatId', () => {
        it('should return chatId from env', () => {
            expect((scheduler as any).getChatId()).toBe(chatId);
        });

        it('should return null and log error if CHAT_ID is not defined', () => {
            delete process.env.CHAT_ID;
            const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
            expect((scheduler as any).getChatId()).toBeNull();
            expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('CHAT_ID não definido'));
            consoleSpy.mockRestore();
        });
    });

    describe('runDailyCheck', () => {
        it('should handle trained user', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: true });
            (memeService.getCongratsMessage as jest.Mock).mockResolvedValue({ message: 'Congrats!', audioSearchTerm: 'applause' });
            (myInstantsService.getBestMatchAudio as jest.Mock).mockResolvedValue({ audioUrl: 'http://audio.url', title: 'Applause' });

            await scheduler.runDailyCheck();

            expect(workoutService.logWorkout).not.toHaveBeenCalledWith(chatId, true, expect.anything());
            // Aviso é só texto: parabeniza via sendMessage, sem áudio.
            expect(mockBot.sendMessage).toHaveBeenCalledWith(chatId, 'Congrats!', undefined);
            expect(mockBot.sendAudio).not.toHaveBeenCalled();
        });

        it('should handle untrained user with text roast and action buttons', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });
            (memeService.getRoastMessage as jest.Mock).mockResolvedValue({ message: 'Roast!', audioSearchTerm: 'sad' });

            await scheduler.runDailyCheck();

            expect(workoutService.logWorkout).toHaveBeenCalledWith(chatId, false);
            // Cobrança é só texto, com botões de treino/cárdio. Sem áudio.
            expect(mockBot.sendMessage).toHaveBeenCalledWith(
                chatId,
                'Roast!',
                expect.objectContaining({ reply_markup: expect.any(Object) })
            );
            expect(mockBot.sendAudio).not.toHaveBeenCalled();
        });
    });

    describe('runDailyCheck when the workout check fails', () => {
        it('sends no roast and records nothing', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockRejectedValue(new Error('DB down'));

            await scheduler.runDailyCheck();

            expect(workoutService.logWorkout).not.toHaveBeenCalled();
            expect(memeService.getRoastMessage).not.toHaveBeenCalled();
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
        });
    });

    describe('closeDay when the workout check fails', () => {
        it('does not record a missed workout', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockRejectedValue(new Error('DB down'));
            await scheduler.closeDay();
            expect(workoutService.logWorkout).not.toHaveBeenCalled();
        });
    });

    describe('when the database cannot be read', () => {
        const down = () => Promise.reject(new Error('DB down'));
        const healthyDay = () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ cardio: true });
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(2000);
            (workoutService.getStreak as jest.Mock).mockResolvedValue(3);
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: true });
        };

        beforeEach(() => {
            (scheduler as any).retryDelaysMs = [0, 0, 0];
            (memeService.getWaterReminder as jest.Mock).mockResolvedValue({ message: 'Beba!' });
            (memeService.getFoodReminder as jest.Mock).mockResolvedValue({ message: 'Coma!' });
        });

        it('stays quiet instead of nagging about water or a meal', async () => {
            (metricsService.getTodaySum as jest.Mock).mockImplementation(down);
            (habitsService.getStatus as jest.Mock).mockImplementation(down);

            await scheduler.sendWaterReminder();
            await scheduler.sendFoodReminder('almoco');

            expect(mockBot.sendMessage).not.toHaveBeenCalled();
        });

        it.each([
            ['habits', () => (habitsService.getStatus as jest.Mock).mockImplementation(down)],
            ['water', () => (metricsService.getTodaySum as jest.Mock).mockImplementation(down)],
            ['streak', () => (workoutService.getStreak as jest.Mock).mockImplementation(down)],
            ['workout', () => (workoutService.checkDailyMessages as jest.Mock).mockImplementation(down)],
        ])('retries and then says so instead of grading the day without %s', async (_name, breakRead) => {
            healthyDay();
            breakRead();

            await scheduler.sendDailyReport();

            expect(workoutService.checkDailyMessages).toHaveBeenCalledTimes(4);
            expect(mockBot.sendMessage).toHaveBeenCalledTimes(1);
            expect(mockBot.sendMessage).toHaveBeenCalledWith(chatId, expect.stringContaining('Não consegui ler seus dados'));
            expect(sendDailyDashboard).not.toHaveBeenCalled();
        });

        it('sends the real report when the database is back on a retry', async () => {
            healthyDay();
            (metricsService.getTodaySum as jest.Mock).mockImplementationOnce(down);

            await scheduler.sendDailyReport();

            const [, report] = mockBot.sendMessage.mock.calls[0];
            expect(report).toContain('2000ml');
            expect(report).toContain('Feito ✅');
        });
    });

    describe('sendMorningReminder', () => {
        it('should send morning reminder', async () => {
            (memeService.getMorningReminder as jest.Mock).mockResolvedValue({ message: 'Good morning!', audioSearchTerm: 'sunny' });
            (myInstantsService.getBestMatchAudio as jest.Mock).mockResolvedValue({ audioUrl: 'http://sunny.url', title: 'Sunny' });

            await scheduler.sendMorningReminder();

            // Cardápio (com teclado) + lembrete da Mika, ambos só texto.
            expect(mockBot.sendMessage).toHaveBeenCalledWith(chatId, expect.any(String), expect.any(Object));
            expect(mockBot.sendMessage).toHaveBeenCalledWith(chatId, 'Good morning!', undefined);
        });
    });

    describe('janela acordar–dormir', () => {
        // 14h BRT, com a janela da pessoa fechada antes dessa hora (acorda às 15h) ou aberta.
        beforeEach(() => jest.useFakeTimers({ now: new Date('2026-09-26T17:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'] }));
        afterEach(() => { jest.useRealTimers(); prefsService.get.mockResolvedValue(ALWAYS_AWAKE); });

        it('fica em silêncio para refeição, hábitos e cobrança fora da janela', async () => {
            prefsService.get.mockResolvedValue({ waterGoalMl: 2000, wakeHour: 15, sleepHour: 23 });
            (habitsService.getStatus as jest.Mock).mockResolvedValue({});
            (habitsService.getUncompletedHabits as jest.Mock).mockResolvedValue(['treino']);
            await scheduler.sendFoodReminder('almoco');
            await scheduler.sendHabitsCheckReminder();
            await scheduler.sendConditionalReminder();
            await scheduler.sendWaterReminder();
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
        });

        it('manda a refeição quando a hora cai dentro da janela', async () => {
            prefsService.get.mockResolvedValue({ waterGoalMl: 2000, wakeHour: 7, sleepHour: 23 });
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ almoco: false });
            (memeService.getFoodReminder as jest.Mock).mockResolvedValue({ message: 'Eat!' });
            await scheduler.sendFoodReminder('almoco');
            expect(mockBot.sendMessage).toHaveBeenCalled();
        });
    });

    describe('sendConditionalReminder', () => {
        it('should send reminder if not trained', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });       
            (memeService.getConditionalReminder as jest.Mock).mockResolvedValue({ message: 'Train now!' });

            await scheduler.sendConditionalReminder();

            expect(mockBot.sendMessage).toHaveBeenCalledWith(
                chatId,
                'Train now!',
                expect.objectContaining({ reply_markup: expect.any(Object) })
            );
        });
    });

    describe('sendWaterReminder', () => {
        // 14h BRT: meta proporcional = 58% de 2000ml (1167ml). Só o relógio é falso.
        beforeEach(() => {
            jest.useFakeTimers({ now: new Date('2026-09-26T17:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'] });
            prefsService.get.mockResolvedValue({ waterGoalMl: 2000, wakeHour: 7, sleepHour: 23 });
        });
        afterEach(() => jest.useRealTimers());

        it('skips the reminder when water intake is on pace', async () => {
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(1200);
            await scheduler.sendWaterReminder();
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
            expect(memeService.getWaterReminder).not.toHaveBeenCalled();
        });

        it('should send water reminder', async () => {
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(500);
            (memeService.getWaterReminder as jest.Mock).mockResolvedValue({ message: 'Drink water!' });   
            await scheduler.sendWaterReminder();
            expect(mockBot.sendMessage).toHaveBeenCalledWith(
                chatId,
                'Drink water!',
                expect.objectContaining({ reply_markup: expect.any(Object) })
            );
        });
    });

    describe('sendFoodReminder', () => {
        it('skips the reminder when the meal is already marked', async () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ almoco: true });
            await scheduler.sendFoodReminder('almoco');
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
            expect(memeService.getFoodReminder).not.toHaveBeenCalled();
        });

        it('should send food reminder', async () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ almoco: false });
            (memeService.getFoodReminder as jest.Mock).mockResolvedValue({ message: 'Eat healthy!' });    
            await scheduler.sendFoodReminder('almoco');
            expect(mockBot.sendMessage).toHaveBeenCalledWith(
                chatId,
                expect.stringContaining('Hora do almoço'),
                expect.objectContaining({ reply_markup: expect.any(Object) })
            );
        });
    });

    describe('sendHabitsCheckReminder', () => {
        it('should congratulate if all habits done', async () => {
            (habitsService.getUncompletedHabits as jest.Mock).mockResolvedValue([]);
            await scheduler.sendHabitsCheckReminder();
            expect(mockBot.sendMessage).toHaveBeenCalledWith(chatId, 'LLM Mika', undefined);
        });

        it('should send reminder if habits pending', async () => {
            (habitsService.getUncompletedHabits as jest.Mock).mockResolvedValue(['treino', 'leitura']);

            await scheduler.sendHabitsCheckReminder();

            expect(mockBot.sendMessage).toHaveBeenCalledWith(
                chatId,
                'LLM Mika',
                expect.objectContaining({ reply_markup: expect.any(Object) })
            );
        });
    });

    describe('sendDailyReport', () => {
        it('should count official workout as completed treino habit', async () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({
                treino: false,
                cardio: false,
                alongamento: false,
                leitura: false,
                meditacao: false,
                fio_dental: false,
                suplemento: false,
                cafe: false,
                almoco: false,
                cafe_tarde: false,
                jantar: false,
                sem_acucar: false,
            });
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(0);
            (workoutService.getStreak as jest.Mock).mockResolvedValue(1);
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: true });

            await scheduler.sendDailyReport();

            const report = (mockBot.sendMessage as jest.Mock).mock.calls[0][1];
            expect(report).toContain('✅ 💪 Treino');
            expect(report).toContain(`📊 <b>Hábitos:</b> 1/${HABITS.length}`);
            expect(report).toContain('💪 <b>Treino:</b> Feito ✅');
        });

        it('offers buttons only for what is still pending, and sends no GIF', async () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ cardio: true });
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(0);
            (workoutService.getStreak as jest.Mock).mockResolvedValue(0);
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });

            await scheduler.sendDailyReport();

            const opts = (mockBot.sendMessage as jest.Mock).mock.calls[0][2];
            expect(opts.reply_markup.inline_keyboard).toEqual([[expect.objectContaining({ callback_data: 'mark_trained' })]]);
            expect(sendGifMessage).not.toHaveBeenCalled();
        });

        describe('Mika em vídeo', () => {
            const flush = () => new Promise(resolve => setImmediate(resolve));
            beforeEach(() => {
                (habitsService.getStatus as jest.Mock).mockResolvedValue({});
                (metricsService.getTodaySum as jest.Mock).mockResolvedValue(0);
                (workoutService.getStreak as jest.Mock).mockResolvedValue(0);
                (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });
            });

            it('envia o vídeo no lugar da voz quando o render funciona', async () => {
                (isMikaVideoEnabled as jest.Mock).mockReturnValue(true);
                (sendMikaVideo as jest.Mock).mockResolvedValue(true);

                await scheduler.sendDailyReport();
                await flush();

                expect(sendMikaVideo).toHaveBeenCalledWith(mockBot, chatId, 'mock/audio/path.mp3');
                expect(mockBot.sendVoice).not.toHaveBeenCalled();
            });

            it('cai na voz quando o vídeo falha', async () => {
                (isMikaVideoEnabled as jest.Mock).mockReturnValue(true);
                (sendMikaVideo as jest.Mock).mockResolvedValue(false);

                await scheduler.sendDailyReport();
                await flush();

                expect(mockBot.sendVoice).toHaveBeenCalledWith(chatId, 'mock/audio/path.mp3');
            });

            it('não renderiza nada com o vídeo desligado e mantém a voz', async () => {
                (isMikaVideoEnabled as jest.Mock).mockReturnValue(false);

                await scheduler.sendDailyReport();

                expect(sendMikaVideo).not.toHaveBeenCalled();
                expect(mockBot.sendVoice).toHaveBeenCalledWith(chatId, 'mock/audio/path.mp3');
            });
        });

        it('sends the image dashboard with the same reconciled numbers as the text', async () => {
            (habitsService.getStatus as jest.Mock).mockResolvedValue({ treino: false, cardio: true });
            (metricsService.getTodaySum as jest.Mock).mockResolvedValue(1500);
            (workoutService.getStreak as jest.Mock).mockResolvedValue(3);
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: true });

            await scheduler.sendDailyReport();

            // Treino vem de workout_logs mesmo com daily_habits.treino=false: imagem não pode divergir do texto.
            expect(sendDailyDashboard).toHaveBeenCalledWith(mockBot, chatId, chatId, expect.objectContaining({
                trained: true, cardio: true, habitsCompleted: 2, habitsTotal: HABITS.length, water: 1500, streak: 3,
            }));
        });
    });

    describe('closeDay', () => {
        it('records a missed workout silently', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });
            await scheduler.closeDay();
            expect(workoutService.logWorkout).toHaveBeenCalledWith(chatId, false);
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
        });

        it('does not touch a day that was trained', async () => {
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: true });
            await scheduler.closeDay();
            expect(workoutService.logWorkout).not.toHaveBeenCalled();
        });
    });

    describe('withLock no Redis (SET NX atômico)', () => {
        afterEach(() => { (redisService.isConnected as jest.Mock).mockReset(); });

        it('pula o job quando outro processo já pegou o lock', async () => {
            (redisService.isConnected as jest.Mock).mockReturnValue(true);
            (redisService.setIfAbsent as jest.Mock).mockResolvedValue(false);

            await scheduler.closeDay();

            expect(workoutService.checkDailyMessages).not.toHaveBeenCalled();
            expect(workoutService.logWorkout).not.toHaveBeenCalled();
            expect(redisService.del).not.toHaveBeenCalled();
        });

        it('executa e libera o lock quando adquirido', async () => {
            (redisService.isConnected as jest.Mock).mockReturnValue(true);
            (redisService.setIfAbsent as jest.Mock).mockResolvedValue(true);
            (workoutService.checkDailyMessages as jest.Mock).mockResolvedValue({ trained: false });

            await scheduler.closeDay();

            expect(redisService.setIfAbsent).toHaveBeenCalledWith('lock:close_day', 'locked', 600);
            expect(workoutService.logWorkout).toHaveBeenCalledWith(chatId, false);
            expect(redisService.del).toHaveBeenCalledWith('lock:close_day');
        });
    });

    describe('sendGoodMorning', () => {
        afterEach(() => { delete process.env.USER_ID; });

        it('sends one consolidated card: diet and escaped Mika line inside the menu message', async () => {
            const menuSpy = jest.spyOn(MenuController.prototype, 'sendGoodMorningMenu').mockResolvedValue();
            (memeService.getMorningReminder as jest.Mock).mockResolvedValue({ message: 'Bora <já>' });

            await scheduler.sendGoodMorning();

            const extra = menuSpy.mock.calls[0][2] as string;
            expect(extra).toContain('Cardápio de hoje');
            expect(extra).toContain('Bora &lt;já&gt;');
            expect(mockBot.sendMessage).not.toHaveBeenCalled();
            menuSpy.mockRestore();
        });

        it('should build the menu with USER_ID (data owner), delivering to CHAT_ID', async () => {
            process.env.USER_ID = '777';
            const menuSpy = jest.spyOn(MenuController.prototype, 'sendGoodMorningMenu').mockResolvedValue();
            (memeService.getMorningReminder as jest.Mock).mockResolvedValue({ message: 'Bom dia!' });

            await scheduler.sendGoodMorning();

            expect(menuSpy).toHaveBeenCalledWith(chatId, 777, expect.stringContaining('Cardápio de hoje'));
            menuSpy.mockRestore();
        });

        it('should fall back to CHAT_ID as user when USER_ID is absent', async () => {
            const menuSpy = jest.spyOn(MenuController.prototype, 'sendGoodMorningMenu').mockResolvedValue();
            (memeService.getMorningReminder as jest.Mock).mockResolvedValue({ message: 'Bom dia!' });

            await scheduler.sendGoodMorning();

            expect(menuSpy).toHaveBeenCalledWith(chatId, chatId, expect.any(String));
            menuSpy.mockRestore();
        });
    });
});

