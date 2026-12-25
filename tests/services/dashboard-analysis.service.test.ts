import { dashboardAnalysisService } from '../../src/services/dashboard-analysis.service';
import { dashboardService } from '../../src/services/dashboard.service';
import { ollamaService } from '../../src/services/ollama.service';

jest.mock('../../src/services/redis.service', () => ({ redisService: { get: jest.fn().mockResolvedValue(null), set: jest.fn() } }));
jest.mock('../../src/services/ollama.service', () => ({ ollamaService: { generateDynamicResponse: jest.fn() } }));
jest.mock('../../src/services/dashboard.service', () => ({ dashboardService: { getDailyProgress: jest.fn(), getRangeProgress: jest.fn() } }));

const prompt = () => (ollamaService.generateDynamicResponse as jest.Mock).mock.calls.at(-1)[0] as string;

describe('números da análise da Mika em pt-BR', () => {
  beforeEach(() => (ollamaService.generateDynamicResponse as jest.Mock).mockResolvedValue({ message: 'ok' }));

  it('dia: peso e variação com vírgula', async () => {
    (dashboardService.getDailyProgress as jest.Mock).mockResolvedValue({
      water: 1200, weight: 81.5, weightDiff: 81.5 - 84.6, trained: true, streak: 3, habitsCompleted: 4, habitsTotal: 14,
    });
    await dashboardAnalysisService.getAnalysis(7, 'daily');
    expect(prompt()).toContain('pesou 81,5kg hoje (-3,1kg desde o início)');
  });

  it('semana: peso inicial e final com vírgula', async () => {
    (dashboardService.getRangeProgress as jest.Mock).mockResolvedValue({
      days: Array(7), workoutsTrained: 4, avgWater: 1900, habitsAvgPct: 70, weightStart: 82, weightEnd: 81.5,
    });
    await dashboardAnalysisService.getAnalysis(7, 'weekly');
    expect(prompt()).toContain('peso foi de 82,0kg para 81,5kg');
  });
});
