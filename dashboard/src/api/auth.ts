import { normalizeBaseUrl } from '../lib/config';

export interface DeviceStart { deviceCode: string; userCode: string; verificationUri: string; expiresIn: number; interval: number }
export type PollResult = { status: 'pending' | 'slow_down' } | { status: 'ok'; token: string; login: string };

async function post<T>(baseUrl: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? `http_${res.status}`);
  return data as T;
}

/** Parâmetros de login embutidos no build (variáveis do GitHub APP_GITHUB_*); vazios = sem checagem. */
export const bakedAuth = () => ({
  clientId: import.meta.env.VITE_GITHUB_CLIENT_ID?.trim() || '',
  allowedUser: import.meta.env.VITE_GITHUB_ALLOWED_USER?.trim() || '',
});

export interface AuthConfig { github: boolean; allowedUser?: string; clientId?: string }

export const fetchAuthConfig = async (baseUrl: string): Promise<AuthConfig | null> => {
  try { return (await (await fetch(`${normalizeBaseUrl(baseUrl)}/auth/config`)).json()) as AuthConfig; }
  catch { return null; }
};

export const githubConfig = async (baseUrl: string): Promise<boolean> => (await fetchAuthConfig(baseUrl))?.github === true;

/** O servidor precisa usar o mesmo OAuth App e usuário com que o APK foi gerado. */
export function authMismatch(server: AuthConfig | null, baked = bakedAuth()): string | null {
  if (!server?.github) return null;
  if (baked.clientId && server.clientId && baked.clientId !== server.clientId) return 'Este servidor usa outro OAuth App do GitHub que o do app.';
  if (baked.allowedUser && server.allowedUser && baked.allowedUser.toLowerCase() !== server.allowedUser.toLowerCase()) return 'Este servidor libera outro usuário do GitHub que o do app.';
  return null;
}
export const startGithubLogin = (baseUrl: string) => post<DeviceStart>(baseUrl, '/auth/github/device');
export const pollGithubLogin = (baseUrl: string, deviceCode: string) => post<PollResult>(baseUrl, '/auth/github/poll', { deviceCode });
