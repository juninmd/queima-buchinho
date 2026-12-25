import { describe, expect, it } from 'vitest';
import { fmtDecimal, fmtDelta, fmtKg, parseDecimal, parseInteger } from './number';

describe('parseDecimal', () => {
  it('aceita vírgula e ponto', () => {
    expect(parseDecimal('82,5')).toBe(82.5);
    expect(parseDecimal(' 82.5 ')).toBe(82.5);
    expect(parseDecimal('80')).toBe(80);
  });
  it('recusa valor ambíguo em vez de adivinhar', () => {
    for (const bad of ['82,5kg', '1.234,5', '', 'abc', '-3', '8,,5']) expect(parseDecimal(bad)).toBeNull();
  });
});

describe('parseInteger', () => {
  it('aceita separador de milhar', () => {
    expect(parseInteger('10.000')).toBe(10000);
    expect(parseInteger('8000')).toBe(8000);
  });
  it('recusa decimais e texto', () => {
    expect(parseInteger('8,5')).toBeNull();
    expect(parseInteger('oito')).toBeNull();
  });
});

describe('fmtKg', () => {
  it('usa uma casa decimal em pt-BR', () => expect(fmtKg(82.5)).toBe('82,5'));
});

describe('fmtDecimal', () => {
  it('usa vírgula e omite a casa vazia', () => {
    expect(fmtDecimal(81.5)).toBe('81,5');
    expect(fmtDecimal(80)).toBe('80');
    expect(fmtDecimal(83.05000000000001)).toBe('83,05');
  });
});

describe('fmtDelta', () => {
  it('mostra o sinal e a vírgula', () => {
    expect(fmtDelta(0.4)).toBe('+0,4');
    expect(fmtDelta(-3.0999999999999943)).toBe('−3,1');
  });
  it('não inventa sinal para variação que arredonda para zero', () => {
    expect(fmtDelta(0)).toBe('0,0');
    expect(fmtDelta(-0.04)).toBe('0,0');
  });
});
