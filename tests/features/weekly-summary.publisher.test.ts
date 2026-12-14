import { sendWeeklySummary } from '../../src/features/weekly-summary/summary.publisher';

jest.mock('../../src/features/weekly-summary/summary.service', () => ({
  collectWeeklySummary: jest.fn().mockResolvedValue({
    days: 7, workouts: 4, workoutsPrev: 5, avgWaterMl: 1640, waterGoalMl: 2000,
    weightStart: null, weightEnd: null, sleepAvgHours: null, worstHabit: null,
  }),
}));
jest.mock('../../src/services/mika.service', () => ({ mikaService: { response: jest.fn() } }));
jest.mock('../../src/services/redis.service', () => ({ redisService: { isConnected: () => false } }));
jest.mock('../../src/features/push/push.hooks', () => ({ pushWeekly: jest.fn() }));

const { mikaService } = jest.requireMock('../../src/services/mika.service');
const { pushWeekly } = jest.requireMock('../../src/features/push/push.hooks');
const bot = { sendMessage: jest.fn().mockResolvedValue({}) } as any;

describe('sendWeeklySummary', () => {
  beforeEach(() => { jest.clearAllMocks(); process.env.CHAT_ID = '123'; delete process.env.USER_ID; });
  afterAll(() => { delete process.env.CHAT_ID; });

  it('manda o card com a frase da Mika e o push', async () => {
    mikaService.response.mockResolvedValue({ message: 'Quatro treinos <b>.' });
    await sendWeeklySummary(bot);
    const [chat, text, opts] = bot.sendMessage.mock.calls[0];
    expect(chat).toBe(123);
    expect(text).toContain('Treinou 4 de 7 dias');
    expect(text).toContain('Quatro treinos &lt;b&gt;.');
    expect(opts).toEqual({ parse_mode: 'HTML' });
    expect(pushWeekly).toHaveBeenCalledWith(123, 4, 7);
  });

  it('com a Mika fora do ar, usa a frase de reserva e ainda envia', async () => {
    mikaService.response.mockRejectedValue(new Error('llm'));
    await sendWeeklySummary(bot);
    expect(bot.sendMessage.mock.calls[0][1]).toContain('razoável');
  });

  it('sem CHAT_ID não envia nada', async () => {
    delete process.env.CHAT_ID;
    await sendWeeklySummary(bot);
    expect(bot.sendMessage).not.toHaveBeenCalled();
  });
});
