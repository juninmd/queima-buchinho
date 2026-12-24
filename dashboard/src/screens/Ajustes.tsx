import { Badge, Button } from '@juninmd/sonido';
import { useApp } from '../app/AppProvider';
import { useInstall } from '../app/useInstall';
import { flushQueue } from '../api/client';
import { discardAll } from '../lib/queue';
import { ConnectionCard } from '../components/ConnectionCard';
import { PrefsCard } from '../components/PrefsCard';
import { PauseCard } from '../components/PauseCard';
import { PushCard } from '../components/PushCard';
import { Header } from '../components/ui/Header';
import { Panel } from '../components/ui/Panel';

export function Ajustes({ onSignOut }: { onSignOut: () => void }) {
  const { pending, online, refresh, go } = useApp();
  const discard = () => {
    if (window.confirm(`Apagar ${pending} registro(s) que ainda não foram enviados?`)) { discardAll(); void refresh(); }
  };
  const { installed, canPrompt, ios, install } = useInstall();

  return (
    <>
      <Header subtitle="Conta e app" title="Ajustes" right={<Button variant="secondary" onClick={() => go('hoje')}>Voltar</Button>} />
      <Panel aria-label="Instalar no celular">
        <h2>Instalar no celular {installed && <Badge tone="success">instalado</Badge>}</h2>
        {installed ? <p className="sub">Abre em tela cheia e funciona sem internet.</p> : (
          <>
            <p className="sub">{ios ? 'No iPhone: toque em Compartilhar e depois em Adicionar à Tela de Início.' : 'Abre em tela cheia, funciona sem internet e envia lembretes como o Telegram.'}</p>
            {canPrompt && <Button variant="primary" onClick={() => void install()}>Adicionar à tela inicial</Button>}
          </>
        )}
      </Panel>
      <PushCard />
      <PrefsCard />
      <PauseCard />
      <Panel aria-label="Sincronização">
        <h2>Sincronização <Badge tone={online ? 'success' : 'warning'} dot>{online ? 'online' : 'offline'}</Badge></h2>
        <p className="sub">{pending ? `${pending} ação(ões) aguardando envio.` : 'Tudo sincronizado.'}</p>
        <div className="btns">
          <Button variant="secondary" disabled={!online} onClick={() => void flushQueue().then(refresh)}>Sincronizar agora</Button>
          {pending > 0 && <Button variant="danger" onClick={discard}>Descartar</Button>}
        </div>
      </Panel>
      <ConnectionCard onSignOut={onSignOut} />
    </>
  );
}
