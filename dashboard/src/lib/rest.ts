import type { FichaExercise } from '../api/contract';

/** Descanso em andamento. Guarda o instante do fim, não um contador: sobrevive a tela apagada, troca de app e recarga. */
export interface Rest {
  exKey: string; endsAt: number; totalMs: number; next: string;
  /** Bi-set e circuito: o próximo exercício vem sem parar, então não há contagem. */
  direct?: boolean;
}

type Lift = Pick<FichaExercise, 'key' | 'nome' | 'series' | 'descansoS'>;
type Sets = Record<string, number>;

/** Quantos exercícios se fazem seguidos antes de descansar. A API só diz isso no texto do método. */
export function groupSize(metodo: string, total: number): number {
  if (/^bi-?set/i.test(metodo)) return 2;
  return /^circuito/i.test(metodo) ? Math.max(1, total) : 1;
}

/** Depois de marcar uma série: descansa o tempo da ficha ou, no meio do bi-set, segue direto. `null` no fim do treino. */
export function startRest(lifts: Lift[], sets: Sets, exKey: string, now: number, size = 1): Rest | null {
  const at = lifts.findIndex(l => l.key === exKey);
  const current = lifts[at];
  if (!current) return null;
  const done = (l: Lift) => Math.min(sets[l.key] ?? 0, l.series);
  const open = (l: Lift) => done(l) < l.series;
  const setOf = (l: Lift) => `Série ${done(l) + 1} de ${l.series} · ${l.nome}`;
  const start = at - (at % size);
  const group = lifts.slice(start, start + size);

  const partner = [...lifts.slice(at + 1, start + size), ...lifts.slice(start, at)].find(l => open(l) && done(l) < done(current));
  if (partner) return { exKey, endsAt: now, totalMs: 0, next: setOf(partner), direct: true };

  const inGroup = group.filter(open).sort((a, b) => done(a) - done(b))[0];
  const after = [...lifts.slice(start + size), ...lifts.slice(0, start)].find(open);
  const next = inGroup ? setOf(inGroup) : after && `Agora: ${after.nome}`;
  const totalMs = current.descansoS * 1000;
  return totalMs > 0 && next ? { exKey, endsAt: now + totalMs, totalMs, next } : null;
}

export const addRest = (rest: Rest, ms: number, now: number): Rest => {
  const endsAt = Math.max(rest.endsAt, now) + ms;
  return { ...rest, endsAt, totalMs: Math.max(rest.totalMs, endsAt - now) };
};

export const remainingMs = (rest: Rest, now: number): number => Math.max(0, rest.endsAt - now);

/** Arredonda para cima: "0:01" fica na tela até o descanso acabar de fato. */
export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
