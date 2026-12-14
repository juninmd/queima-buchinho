import { WATER_GOAL_ML } from '../../config/constants';

export interface UserPrefs {
  waterGoalMl: number;
  /** Hora em que a pessoa costuma acordar: antes dela não há cobrança de água nem de refeição. */
  wakeHour: number;
  /** Hora em que costuma dormir: depois dela, silêncio. */
  sleepHour: number;
}

export const DEFAULT_PREFS: UserPrefs = { waterGoalMl: WATER_GOAL_ML, wakeHour: 7, sleepHour: 23 };

export const PREF_LIMITS = {
  waterGoalMl: { min: 1000, max: 6000, step: 250 },
  wakeHour: { min: 4, max: 11 },
  sleepHour: { min: 20, max: 23 },
} as const;

const inRange = (v: number, { min, max }: { min: number; max: number }) => Number.isInteger(v) && v >= min && v <= max;

/** `null` quando algum campo está fora da faixa; a meta de água precisa ser múltipla de 250 ml. */
export function validatePrefs(p: UserPrefs): UserPrefs | null {
  const { waterGoalMl, wakeHour, sleepHour } = PREF_LIMITS;
  if (!inRange(p.waterGoalMl, waterGoalMl) || p.waterGoalMl % waterGoalMl.step !== 0) return null;
  if (!inRange(p.wakeHour, wakeHour) || !inRange(p.sleepHour, sleepHour)) return null;
  return p;
}

/** Fim da janela de hidratação: 4 h antes de dormir (com os padrões 07h e 23h, a janela clássica 07h–19h). */
export const waterWindow = (p: UserPrefs): { start: number; end: number } => ({ start: p.wakeHour, end: p.sleepHour - 4 });

/** Lembretes só valem entre acordar e dormir. */
export const isAwakeAt = (p: UserPrefs, hour: number): boolean => hour >= p.wakeHour && hour < p.sleepHour;
