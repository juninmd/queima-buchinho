import { describe, expect, it } from 'vitest';
import { addRest, clock, groupSize, remainingMs, startRest } from './rest';

const lifts = [
  { key: 'supino', nome: 'Supino', series: 3, descansoS: 45 },
  { key: 'remada', nome: 'Remada', series: 2, descansoS: 60 },
];
const T0 = 1_800_000_000_000;

describe('descanso entre séries', () => {
  it('usa o tempo da ficha e diz qual é a próxima série', () => {
    const rest = startRest(lifts, { supino: 1 }, 'supino', T0)!;
    expect(rest.endsAt).toBe(T0 + 45_000);
    expect(rest.next).toBe('Série 2 de 3 · Supino');
  });

  it('aponta o próximo exercício depois da última série', () => {
    expect(startRest(lifts, { supino: 3 }, 'supino', T0)?.next).toBe('Agora: Remada');
  });

  it('volta ao exercício que ficou para trás', () => {
    expect(startRest(lifts, { supino: 1, remada: 2 }, 'remada', T0)?.next).toBe('Agora: Supino');
  });

  it('não descansa depois da última série do treino nem sem tempo na ficha', () => {
    expect(startRest(lifts, { supino: 3, remada: 2 }, 'remada', T0)).toBeNull();
    expect(startRest([{ ...lifts[0]!, descansoS: 0 }], { supino: 1 }, 'supino', T0)).toBeNull();
    expect(startRest(lifts, {}, 'outro', T0)).toBeNull();
  });

  it('no bi-set segue direto para o par e só descansa ao fim dele', () => {
    const direct = startRest(lifts, { supino: 1 }, 'supino', T0, 2)!;
    expect(direct).toMatchObject({ direct: true, totalMs: 0, next: 'Série 1 de 2 · Remada' });
    const rest = startRest(lifts, { supino: 1, remada: 1 }, 'remada', T0, 2)!;
    expect(rest).toMatchObject({ totalMs: 60_000, next: 'Série 2 de 3 · Supino' });
    expect(rest.direct).toBeUndefined();
  });

  it('no circuito passa por todos antes de descansar', () => {
    const volta = [...lifts, { key: 'prancha', nome: 'Prancha', series: 2, descansoS: 30 }];
    expect(startRest(volta, { supino: 1, remada: 1 }, 'remada', T0, 3)).toMatchObject({ direct: true, next: 'Série 1 de 2 · Prancha' });
    expect(startRest(volta, { supino: 1, remada: 1, prancha: 1 }, 'prancha', T0, 3)).toMatchObject({ totalMs: 30_000, next: 'Série 2 de 3 · Supino' });
  });

  it('lê do método da ficha quantos exercícios vão seguidos', () => {
    expect(groupSize('Bi-set (exercícios 1+2, 3+4, 5+6), descanso só ao fim de cada par', 6)).toBe(2);
    expect(groupSize('Circuito: 3-4 voltas, descanso só ao fim de cada volta', 6)).toBe(6);
    expect(groupSize('Séries tradicionais: termine todas as séries de um exercício antes do próximo', 6)).toBe(1);
  });

  it('conta pelo relógio: voltar ao app depois de 40 s mostra 5 s, e nunca fica negativo', () => {
    const rest = startRest(lifts, { supino: 1 }, 'supino', T0)!;
    expect(remainingMs(rest, T0 + 40_000)).toBe(5_000);
    expect(remainingMs(rest, T0 + 90_000)).toBe(0);
  });

  it('+15 s soma ao que falta, ou recomeça de agora se já acabou', () => {
    const rest = startRest(lifts, { supino: 1 }, 'supino', T0)!;
    expect(remainingMs(addRest(rest, 15_000, T0 + 40_000), T0 + 40_000)).toBe(20_000);
    expect(remainingMs(addRest(rest, 15_000, T0 + 60_000), T0 + 60_000)).toBe(15_000);
  });

  it('formata para cima', () => {
    expect(clock(60_000)).toBe('1:00');
    expect(clock(9_100)).toBe('0:10');
    expect(clock(0)).toBe('0:00');
  });
});
