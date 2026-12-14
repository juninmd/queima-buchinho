import { escapeHtml } from '../../utils/html';

export interface WeeklySummary {
  days: number;
  workouts: number;
  workoutsPrev: number;
  avgWaterMl: number;
  waterGoalMl: number;
  weightStart: number | null;
  weightEnd: number | null;
  sleepAvgHours: number | null;
  /** Hábito com menos conclusões na semana; `null` quando todos passaram de 5 de 7. */
  worstHabit: { emoji: string; label: string; done: number } | null;
}

const br = (n: number, digits = 1): string => n.toFixed(digits).replace('.', ',');
const ml = (n: number): string => Math.round(n).toLocaleString('pt-BR');

function weightLine(s: WeeklySummary): string | null {
  if (s.weightStart === null || s.weightEnd === null) return null;
  const diff = s.weightEnd - s.weightStart;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  return `⚖️ Peso ${br(s.weightStart)} → ${br(s.weightEnd)} kg (${sign}${br(Math.abs(diff))})`;
}

/** Texto do card de domingo (HTML do Telegram). Linhas sem dado são omitidas, não preenchidas com zero. */
export function buildWeeklyText(s: WeeklySummary): string {
  const lines = [
    '📊 <b>Semana da Mika</b>',
    `🏋️ Treinou ${s.workouts} de ${s.days} dias (semana anterior: ${s.workoutsPrev})`,
    `💧 Água média ${ml(s.avgWaterMl)} ml de ${ml(s.waterGoalMl)} ml`,
    weightLine(s),
    s.sleepAvgHours !== null ? `😴 Sono médio ${br(s.sleepAvgHours)} h` : null,
    s.worstHabit ? `⚠️ Hábito que mais falhou: ${s.worstHabit.emoji} ${escapeHtml(s.worstHabit.label)} (${s.worstHabit.done} de ${s.days})` : null,
  ];
  return lines.filter((l): l is string => l !== null).join('\n');
}

/** Frase final de reserva, usada quando o LLM está fora. */
export function fallbackQuip(s: WeeklySummary): string {
  if (s.workouts >= 5) return 'Semana forte, Mestre. Não se acostuma a ser elogiado.';
  if (s.workouts >= 3) return 'Foi uma semana razoável. A próxima pode ser melhor, e você sabe disso.';
  return 'Semana fraca. A ficha de segunda está esperando, e ela não esquece.';
}
