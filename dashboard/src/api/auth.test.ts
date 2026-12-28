import { describe, expect, it } from 'vitest';
import { authMismatch } from './auth';

const server = { github: true, clientId: 'abc', allowedUser: 'juninmd' };

describe('authMismatch', () => {
  it('aceita quando nada foi embutido no build', () => {
    expect(authMismatch(server, { clientId: '', allowedUser: '' })).toBeNull();
  });
  it('aceita quando client id e usuário batem (usuário sem diferenciar caixa)', () => {
    expect(authMismatch(server, { clientId: 'abc', allowedUser: 'JuninMD' })).toBeNull();
  });
  it('recusa servidor com outro OAuth App', () => {
    expect(authMismatch(server, { clientId: 'zzz', allowedUser: '' })).toMatch(/OAuth App/);
  });
  it('recusa servidor com outro usuário liberado', () => {
    expect(authMismatch(server, { clientId: '', allowedUser: 'outro' })).toMatch(/usuário/);
  });
  it('não bloqueia quando o login GitHub está desligado (token manual segue valendo)', () => {
    expect(authMismatch({ github: false }, { clientId: 'zzz', allowedUser: 'x' })).toBeNull();
    expect(authMismatch(null, { clientId: 'zzz', allowedUser: 'x' })).toBeNull();
  });
});
