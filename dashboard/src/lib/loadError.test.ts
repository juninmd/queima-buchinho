import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '../api/http';
import { loadErrorText } from './loadError';

describe('loadErrorText', () => {
  it('explica o banco fora do ar sem mostrar código', () => {
    const text = loadErrorText(new ApiError(503, 'database_unavailable').message);
    expect(text).toContain('banco de dados do bot está fora do ar');
    expect(text).not.toMatch(/HTTP|database_unavailable/);
  });
  it('separa login vencido e falta de rede', () => {
    expect(loadErrorText(new ApiError(401, 'unauthorized').message)).toContain('login venceu');
    expect(loadErrorText(new NetworkError('network').message)).toContain('não respondeu');
  });
  it('mantém o detalhe do que não conhece', () => {
    expect(loadErrorText(new ApiError(500, 'internal_error').message)).toBe('Erro: internal_error (HTTP 500)');
  });
});
