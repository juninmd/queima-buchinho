import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AppProvider, useApp } from './app/AppProvider';
import { ToastProvider, useToast } from './app/Toast';
import { useNativeBridge } from './app/useNativeBridge';
import { tabFromHash, type Tab } from './app/tabs';
import { Button, StatusBanner } from '@juninmd/sonido';
import { NavBar } from './components/ui/NavBar';
import { Skeleton } from './components/Skeleton';
import { Ajustes } from './screens/Ajustes';
import { Connect } from './screens/Connect';
import { Habitos } from './screens/Habitos';
import { Hoje } from './screens/Hoje';
import { Mika } from './screens/Mika';
import { Treino } from './screens/Treino';
import { loadConfig } from './lib/config';
import { useSonidoTheme } from './lib/sonido';

// Gráficos (recharts) só carregam quando a aba é aberta: o app abre mais leve.
const Progresso = lazy(() => import('./screens/Progresso').then(m => ({ default: m.Progresso })));

function Screen({ onSignOut }: { onSignOut: () => void }) {
  const { tab, go, online, pending, refresh, today, error } = useApp();
  useNativeBridge(go, useToast(), refresh);
  // Com rede mas sem resposta do bot (fora do ar, token trocado), o cache seguia na tela como se
  // fosse o dia atual, sem nenhum aviso: pode ser o de ontem.
  const stale = online && pending === 0 && error !== null && today !== null;
  return (
    <div className="shell">
      <StatusBanner className="net-banner" show={!online || pending > 0} tone={online ? 'info' : 'warning'}>
        {online ? `Sincronizando ${pending} ação(ões)…` : `Sem conexão${pending ? ` · ${pending} na fila` : ''}`}
      </StatusBanner>
      <StatusBanner className="net-banner" show={stale} tone="warning"
        action={<Button size="sm" variant="ghost" onClick={() => void refresh()}>Tentar de novo</Button>}>
        Não consegui atualizar. Dados salvos de {today?.date.split('-').reverse().slice(0, 2).join('/')}.
      </StatusBanner>
      <main className="scr" data-tab={tab}>
        {tab === 'hoje' && <Hoje />}
        {tab === 'habitos' && <Habitos />}
        {tab === 'treino' && <Treino />}
        {tab === 'progresso' && <Suspense fallback={<Skeleton cards={4} />}><Progresso /></Suspense>}
        {tab === 'mika' && <Mika />}
        {tab === 'ajustes' && <Ajustes onSignOut={onSignOut} />}
      </main>
      <NavBar tab={tab} go={go} />
    </div>
  );
}

export function App() {
  useSonidoTheme();
  const [configured, setConfigured] = useState(() => loadConfig() !== null);
  const [tab, setTab] = useState<Tab>(() => tabFromHash(window.location.hash));

  const go = useCallback((t: Tab) => { setTab(t); window.history.replaceState(null, '', `#${t}`); }, []);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <ToastProvider>
      {configured ? (
        <AppProvider tab={tab} go={go}><Screen onSignOut={() => setConfigured(false)} /></AppProvider>
      ) : <div className="connect-wrap"><Connect onConnected={() => setConfigured(true)} /></div>}
    </ToastProvider>
  );
}
