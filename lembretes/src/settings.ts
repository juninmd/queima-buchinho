export interface Settings { notif: boolean; audio: boolean; bg: boolean; hideDone: boolean; hidePending: boolean; goalMl: number }
const KEY = 'qb.lembretes.settings';
const DEF: Settings = { notif: true, audio: false, bg: true, hideDone: false, hidePending: false, goalMl: 0 };

export function loadSettings(): Settings {
  try { return { ...DEF, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return { ...DEF }; }
}
export function saveSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sem storage */ } }

/** Meta de água em ml: inteiro entre 0 (usa a da API) e 10 000; lixo vira 0. */
export const clampGoal = (v: unknown): number => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(10_000, Math.max(0, n)) : 0; };
