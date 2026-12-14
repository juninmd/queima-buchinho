/** Tipos do contrato da API do app: manter em sincronia com docs/pwa/API.md. */
export type HabitCategory = 'fitness' | 'nutrition' | 'wellness';
export interface HabitDef { key: string; emoji: string; label: string; category: HabitCategory }

export interface AppToday {
  date: string;
  weekday: string;
  habitDefs: HabitDef[];
  habits: Record<string, boolean>;
  water: { ml: number; goalMl: number; paceMl: number; celebrationMl: number };
  weight: number | null;
  body: { height: number | null; bodyFat: number | null; muscleMass: number | null; steps: number };
  streak: number;
  trained: boolean;
  cardioDone: boolean;
  pauseUntil: string | null;
}

export interface FichaExercise {
  key: string; nome: string; aparelho: string; img: string; series: number; reps: string;
  descansoS: number; cargaKg: number | null;
  /** Passo da progressão dupla (kg). Opcional: payload antigo em cache não traz. */
  incrementoKg?: number;
}
export interface FichaFase { semana: number; bloco: 'A' | 'B'; nome: string; dica: string; deload: boolean }
export interface Ficha {
  planKey: string; emoji: string; titulo: string; foco: string; metodo: string; data: string;
  fase?: FichaFase;
  exercicios: FichaExercise[];
}
export interface LoadPoint { date: string; loadKg: number }
export interface LoadHistory { points: LoadPoint[]; recordKg: number | null }
export type LoadHistoryMap = Record<string, LoadHistory>;

export interface SleepNight { date: string; hours: number }
export interface SleepProgress { nights: SleepNight[]; avgHours: number | null }

export type BodyType = 'body_fat' | 'muscle_mass' | 'weight';
export interface BodyPoint { date: string; value: number }

export interface Prefs { waterGoalMl: number; wakeHour: number; sleepHour: number }
export interface PrefsLimits {
  waterGoalMl: { min: number; max: number; step: number };
  wakeHour: { min: number; max: number };
  sleepHour: { min: number; max: number };
}

export interface FichaState { ficha: Ficha | null; trained: boolean; cardioDone: boolean }

export type MealKey = 'cafe' | 'almoco' | 'cafe_tarde' | 'jantar';
export interface Diet { day: string; meals: { key: MealKey; text: string; done: boolean }[] }

export type MetricType = 'water' | 'weight' | 'steps' | 'height' | 'body_fat' | 'muscle_mass';
export interface MetricResult { id: number; total?: number }
export type QuickLogResult =
  | { kind: 'water' | 'weight'; id: number; message: string }
  | { kind: 'workout' | 'cardio'; needsConfirm: true }
  | { kind: 'none' };

export interface MediaItem { url: string; preview: string; title: string }
export interface PushPrefs { ficha: boolean; agua: boolean; refeicao: boolean; fechamento: boolean }
export interface PushConfig { enabled: boolean; publicKey: string | null; native: boolean }
export interface PushActionResult { ok: boolean; message: string }
