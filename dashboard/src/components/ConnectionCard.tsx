import { useState } from 'react';
import { Button, TextField } from '@juninmd/sonido';
import { clearConfig, loadConfig, normalizeBaseUrl, saveConfig } from '../lib/config';
import { useToast } from '../app/Toast';
import { Panel } from './ui/Panel';

export function ConnectionCard({ onSignOut }: { onSignOut: () => void }) {
  const toast = useToast();
  const cfg = loadConfig();
  const [url, setUrl] = useState(cfg?.baseUrl ?? '');
  const [token, setToken] = useState(cfg?.token ?? '');

  const save = () => {
    if (!/^https?:\/\//.test(normalizeBaseUrl(url)) || !token.trim()) return toast('Informe a URL (http/https) e o token.');
    saveConfig({ baseUrl: url, token });
    toast('Conexão salva. Recarregando…');
    window.setTimeout(() => window.location.reload(), 600);
  };

  return (
    <Panel aria-label="Conexão">
      <h2>Conexão</h2>
      <TextField label="URL da API" value={url} onChange={e => setUrl(e.target.value)} inputMode="url" autoComplete="off" />
      <TextField label="Token" type="password" value={token} onChange={e => setToken(e.target.value)} autoComplete="off" />
      <div className="btns">
        <Button variant="primary" onClick={save}>Salvar</Button>
        <Button variant="danger" onClick={() => { clearConfig(); onSignOut(); }}>Sair</Button>
      </div>
    </Panel>
  );
}
