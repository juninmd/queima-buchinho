import { habitsService } from '../../src/services/habits.service';
import { metricsService } from '../../src/services/metrics.service';
import { workoutService } from '../../src/services/workout.service';
import { query } from '../../src/config/database';

jest.mock('../../src/config/database', () => ({ query: jest.fn(), pool: { end: jest.fn() } }));
jest.mock('../../src/services/redis.service', () => ({
    redisService: { get: jest.fn().mockResolvedValue(null), set: jest.fn(), del: jest.fn() },
}));

describe('leituras com o banco fora do ar', () => {
    beforeEach(() => {
        jest.spyOn(console, 'error').mockImplementation();
        (query as jest.Mock).mockRejectedValue(new Error('ECONNREFUSED'));
    });
    afterEach(() => jest.restoreAllMocks());

    it('strict lança em vez de inventar um dia zerado', async () => {
        await expect(metricsService.getTodaySum(1, 'water', { strict: true })).rejects.toThrow('ECONNREFUSED');
        await expect(habitsService.getStatus(1, { strict: true })).rejects.toThrow('ECONNREFUSED');
        await expect(workoutService.getStreak(1, { strict: true })).rejects.toThrow('ECONNREFUSED');
    });

    it('a lista de pendências da cobrança também lança', async () => {
        await expect(habitsService.getUncompletedHabits(1)).rejects.toThrow('ECONNREFUSED');
    });

    it('sem strict, telas e comandos seguem com o valor neutro', async () => {
        expect(await metricsService.getTodaySum(1, 'water')).toBe(0);
        expect(Object.values(await habitsService.getStatus(1)).some(Boolean)).toBe(false);
        expect(await workoutService.getStreak(1)).toBe(0);
    });
});
