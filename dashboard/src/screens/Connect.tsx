import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@juninmd/sonido';
import { Panel } from '../components/ui/Panel';
import { authMismatch, fetchAuthConfig, pollGithubLogin, startGithubLogin, type DeviceStart } from '../api/auth';
import { api } from '../api/client';
import { clearConfig, defaultBaseUrl, normalizeBaseUrl, saveConfig } from '../lib/config';

export function Connect({ onConnected }: { onConnected: () => void }) {
  const [url, setUrl] = useState(defaultBaseUrl());
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [device, setDevice] = useState<DeviceStart | null>(null);

  const githubLogin = async () => {
    setBusy(true);
    setError(null);
    const base = normalizeBaseUrl(url);
    try {
      const mismatch = authMismatch(await fetchAuthConfig(base));
      if (mismatch) { setError(mismatch); return; }
      const d = await startGithubLogin(base);
      setDevice(d);
      const deadline = Date.now() + d.expiresIn * 1000;
      let wait = Math.max(d.interval, 5);
      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, wait * 1000));
        const r = await pollGithubLogin(base, d.deviceCode);
        if (r.status === 'slow_down') wait += 5;
        if (r.status === 'ok') { saveConfig({ baseUrl: base, token: r.token }); onConnected(); return; }
      }
      setError('Tempo esgotado. Tente de novo.');
    } catch (err) {
      setError(err instanceof Error && err.message === 'forbidden_user' ? 'Esta conta do GitHub não tem acesso.' : 'Não consegui entrar com o GitHub.');
    } finally { setBusy(false); setDevice(null); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    saveConfig({ baseUrl: normalizeBaseUrl(url), token });
    try { await api.today(); onConnected(); }
    catch (err) {
      clearConfig();
      setError(err instanceof Error && err.message.startsWith('unauthorized') ? 'Token recusado.' : 'Não consegui falar com a API. Confira a URL.');
    } finally { setBusy(false); }
  };

  return (
    <Panel as="form" className="connect" aria-label="Entrar" onSubmit={e => void submit(e)}>
      <h1><span aria-hidden="true">🔥</span> Queima Buchinho</h1>
      <p className="sub">Entre com o GitHub para acessar o seu bot.</p>
      <TextField label="URL da API" value={url} onChange={e => setUrl(e.target.value)} inputMode="url" autoComplete="off" />
      {device && <p className="sub">Abra <a href={device.verificationUri} target="_blank" rel="noreferrer">{device.verificationUri}</a> e digite o código <strong>{device.userCode}</strong>.</p>}
      {error && <p className="sub connect-error" role="alert">{error}</p>}
      <Button type="button" variant="primary" loading={busy} disabled={!url.trim()} onClick={() => void githubLogin()}>{device ? 'Aguardando GitHub…' : 'Entrar com GitHub'}</Button>
      <details className="details"><summary>Usar token manual</summary>
        <TextField label="Token" type="password" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" />
        <Button type="submit" variant="secondary" disabled={busy || !token.trim()}>Conectar com token</Button>
      </details>
    </Panel>
  );
}
