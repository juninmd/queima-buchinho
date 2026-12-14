export interface SleepNight {
  /** Dia (Brasília) em que a pessoa acordou, AAAA-MM-DD. */
  date: string;
  hours: number;
}

export interface SleepStamp { date: string; at: Date }

const MIN_H = 2;
const MAX_H = 14;

/**
 * Casa cada "acordei" com o último "fui dormir" anterior a ele, dentro de 14 h.
 * Noites fora de 2–14 h são descartadas: quase sempre é toque esquecido ou fora de hora,
 * e uma média com 40 h de "sono" é pior que não ter média.
 */
export function pairNights(bedtimes: Date[], wakes: SleepStamp[]): SleepNight[] {
  const beds = [...bedtimes].sort((a, b) => a.getTime() - b.getTime());
  const out: SleepNight[] = [];
  for (const wake of wakes) {
    const prior = beds.filter(b => b < wake.at).pop();
    if (!prior) continue;
    const hours = (wake.at.getTime() - prior.getTime()) / 3_600_000;
    if (hours >= MIN_H && hours <= MAX_H) out.push({ date: wake.date, hours: Math.round(hours * 100) / 100 });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export const averageHours = (nights: SleepNight[]): number | null =>
  nights.length ? Math.round((nights.reduce((a, n) => a + n.hours, 0) / nights.length) * 100) / 100 : null;
