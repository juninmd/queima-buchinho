import { buildWeeklyText, fallbackQuip, type WeeklySummary } from '../../src/features/weekly-summary/summary';

const base: WeeklySummary = {
  days: 7, workouts: 4, workoutsPrev: 5, avgWaterMl: 1640, waterGoalMl: 2000,
  weightStart: 82.4, weightEnd: 81.9, sleepAvgHours: 7.1,
  worstHabit: { emoji: '🧘', label: 'Alongamento', done: 2 },
};

describe('resumo semanal', () => {
  it('monta o card com todos os números', () => {
    const text = buildWeeklyText(base);
    expect(text).toContain('Treinou 4 de 7 dias (semana anterior: 5)');
    expect(text).toContain('Água média 1.640 ml de 2.000 ml');
    expect(text).toContain('Peso 82,4 → 81,9 kg (−0,5)');
    expect(text).toContain('Sono médio 7,1 h');
    expect(text).toContain('Alongamento (2 de 7)');
  });

  it('omite linhas sem dado em vez de inventar zero', () => {
    const text = buildWeeklyText({ ...base, weightStart: null, weightEnd: null, sleepAvgHours: null, worstHabit: null });
    expect(text).not.toContain('Peso');
    expect(text).not.toContain('Sono');
    expect(text).not.toContain('Hábito que mais falhou');
  });

  it('mostra sinal de ganho de peso e escapa o nome do hábito', () => {
    const text = buildWeeklyText({ ...base, weightStart: 80, weightEnd: 80.6, worstHabit: { emoji: '<', label: 'A&B', done: 0 } });
    expect(text).toContain('(+0,6)');
    expect(text).toContain('A&amp;B');
  });

  it('frase de reserva muda com o número de treinos', () => {
    expect(fallbackQuip({ ...base, workouts: 6 })).toContain('forte');
    expect(fallbackQuip({ ...base, workouts: 3 })).toContain('razoável');
    expect(fallbackQuip({ ...base, workouts: 1 })).toContain('fraca');
  });
});
