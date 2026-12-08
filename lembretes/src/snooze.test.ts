import { beforeEach, describe, expect, it } from 'vitest';
import './test-setup';
import { dueSnoozed, loadSnoozes, prune, saveSnoozes, snooze } from './snooze';

describe('soneca', () => {
  it('adia 10 min e vence na janela', () => {
    const s = snooze({}, 'almoco', 720);
    expect(s.almoco).toBe(730);
    expect(dueSnoozed(s, 729, 730)).toEqual(['almoco']);
    expect(dueSnoozed(s, 730, 731)).toEqual([]);
  });
  it('prune remove vencidas e concluídas', () => {
    expect(prune({ a: 700, b: 800, c: 900 }, 750, new Set(['c']))).toEqual({ b: 800 });
  });
  it('soneca perto da meia-noite não passa de 23:59', () => expect(snooze({}, 'x', 1435).x).toBe(1439));
  describe('persistência por dia', () => {
    beforeEach(() => localStorage.clear());
    it('mantém no mesmo dia e descarta no dia seguinte', () => {
      saveSnoozes({ almoco: 730 }, '2026-12-08');
      expect(loadSnoozes('2026-12-08')).toEqual({ almoco: 730 });
      expect(loadSnoozes('2026-12-09')).toEqual({});
    });
    it('formato antigo ou corrompido vira vazio', () => {
      localStorage.setItem('qb.lembretes.snooze', JSON.stringify({ almoco: 730 }));
      expect(loadSnoozes('2026-12-08')).toEqual({});
      localStorage.setItem('qb.lembretes.snooze', '{oops');
      expect(loadSnoozes()).toEqual({});
    });
  });
});
