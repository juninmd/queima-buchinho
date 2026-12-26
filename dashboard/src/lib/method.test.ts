import { describe, expect, it } from 'vitest';
import { splitMethod } from './method';

// Textos reais de src/features/ficha/plans.ts.
describe('splitMethod', () => {
  it.each([
    ['Bi-set (exercícios 1+2, 3+4, 5+6), descanso só ao fim de cada par', 'Bi-set', 'Exercícios 1+2, 3+4, 5+6, descanso só ao fim de cada par'],
    ['Circuito: 3-4 voltas, descanso só ao fim de cada volta', 'Circuito', '3-4 voltas, descanso só ao fim de cada volta'],
    ['Séries tradicionais: termine todas as séries de um exercício antes do próximo', 'Séries tradicionais', 'Termine todas as séries de um exercício antes do próximo'],
  ])('%s', (metodo, name, detail) => expect(splitMethod(metodo)).toEqual({ name, detail }));

  it('sem separador, o texto todo é o nome', () => expect(splitMethod('Livre')).toEqual({ name: 'Livre', detail: '' }));
});
