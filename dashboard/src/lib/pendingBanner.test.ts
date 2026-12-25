import { describe, expect, it } from 'vitest';
import { pendingBanner } from './pendingBanner';

describe('faixa de pendências', () => {
  it('sem rede mostra o tamanho da fila', () => {
    expect(pendingBanner(false, 0, null)).toBe('Sem conexão');
    expect(pendingBanner(false, 2, 'network')).toBe('Sem conexão · 2 na fila');
  });

  it('com rede só diz que está sincronizando se o bot está respondendo', () => {
    expect(pendingBanner(true, 2, null)).toBe('Sincronizando 2 ação(ões)…');
    expect(pendingBanner(true, 2, 'http_error (HTTP 503)')).toContain('O bot não respondeu');
    expect(pendingBanner(true, 2, 'unauthorized (HTTP 401)')).toContain('entre de novo em Ajustes');
  });
});
