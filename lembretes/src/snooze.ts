import { dayKey } from './history';
/** Soneca: id do lembrete → minuto do dia em que deve tocar de novo. */
export type Snoozes = Record<string, number>;
const KEY = 'qb.lembretes.snooze';
export const SNOOZE_MIN = 10;

const LAST_MIN = 23 * 60 + 59;

/** Sonecas valem só no dia em que foram feitas: o minuto do dia não diz a que dia pertence, e uma soneca
 *  velha esconderia o lembrete de hoje. */
export function loadSnoozes(today = dayKey()): Snoozes {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { day?: string; map?: Snoozes } | null;
    return v?.day === today && v.map && typeof v.map === 'object' ? v.map : {};
  } catch { return {}; }
}
export function saveSnoozes(s: Snoozes, today = dayKey()): void { try { localStorage.setItem(KEY, JSON.stringify({ day: today, map: s })); } catch { /* sem storage */ } }
/** Nunca passa de 23:59: o relógio do app é minuto-do-dia e não "vira" para o dia seguinte. */
export const snooze = (s: Snoozes, id: string, now: number, min = SNOOZE_MIN): Snoozes => ({ ...s, [id]: Math.min(now + min, LAST_MIN) });
/** ids cuja soneca venceu em (from, now]. */
export const dueSnoozed = (s: Snoozes, from: number, now: number): string[] =>
  Object.entries(s).filter(([, at]) => at > from && at <= now).map(([id]) => id);
/** Remove sonecas vencidas ou de lembretes já concluídos. */
export const prune = (s: Snoozes, now: number, doneIds: Set<string>): Snoozes =>
  Object.fromEntries(Object.entries(s).filter(([id, at]) => at > now && !doneIds.has(id)));
