import { HabitsController } from '../../src/controllers/habits.controller';
import { habitsService } from '../../src/services/habits.service';
import { metricsService } from '../../src/services/metrics.service';
import { mikaService } from '../../src/services/mika.service';
import { DatabaseError } from '../../src/utils/errors';

jest.mock('../../src/services/habits.service', () => ({ habitsService: { markHabit: jest.fn(), toggleHabit: jest.fn() } }));
jest.mock('../../src/services/metrics.service', () => ({ metricsService: { logMetric: jest.fn(), getTodaySum: jest.fn() } }));
jest.mock('../../src/services/workout.service', () => ({ workoutService: { logWorkout: jest.fn(), resetWorkout: jest.fn() } }));
jest.mock('../../src/services/mika.service', () => ({ mikaService: { response: jest.fn() } }));
jest.mock('../../src/services/media.service', () => ({ mediaService: { getRandomGif: jest.fn() } }));

describe('HabitsController com o banco fora do ar', () => {
  const setup = () => {
    let tap: (q: unknown) => void = () => undefined;
    const bot = {
      on: jest.fn((_event: string, cb: typeof tap) => { tap = cb; }),
      answerCallbackQuery: jest.fn().mockResolvedValue(true),
      sendMessage: jest.fn().mockResolvedValue({}),
      editMessageReplyMarkup: jest.fn().mockResolvedValue(true),
    };
    new HabitsController(bot as never, { refreshMenu: jest.fn() } as never).init();
    return { bot, tap: (data: string) => tap({ id: 'cb', data, from: { id: 7 }, message: { chat: { id: 1 }, message_id: 2 } }) };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (habitsService.markHabit as jest.Mock).mockRejectedValue(new DatabaseError('connect ECONNREFUSED 10.0.0.5:5432'));
    (habitsService.toggleHabit as jest.Mock).mockRejectedValue(new DatabaseError('connect ECONNREFUSED 10.0.0.5:5432'));
    (metricsService.logMetric as jest.Mock).mockResolvedValue(null);
  });

  it.each(['habit_leitura', 'mark_cardio', 'meal_done_almoco', 'add_water_300'])('%s avisa que não salvou, sem confirmar', async (data) => {
    const { bot, tap } = setup();
    tap(data);
    await new Promise(process.nextTick);
    await new Promise(setImmediate);
    expect(bot.answerCallbackQuery).toHaveBeenCalledTimes(1);
    expect(bot.answerCallbackQuery).toHaveBeenCalledWith('cb', { text: expect.stringContaining('Não consegui salvar'), show_alert: true });
    expect(bot.sendMessage).not.toHaveBeenCalled();
    expect(mikaService.response).not.toHaveBeenCalled();
  });
});
