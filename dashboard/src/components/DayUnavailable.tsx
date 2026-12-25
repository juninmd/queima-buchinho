import { useState } from 'react';
import { Button, EmptyState } from '@juninmd/sonido';
import { useApp } from '../app/AppProvider';
import { loadErrorText } from '../lib/loadError';
import { Skeleton } from './Skeleton';

/** Sem dia para mostrar: esqueleto enquanto carrega, motivo e nova tentativa quando falhou. */
export function DayUnavailable() {
  const { error, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  if (!error) return <Skeleton cards={4} />;

  const retry = async () => {
    setBusy(true);
    await refresh();
    setBusy(false);
  };
  return (
    <div role="alert">
      <EmptyState icon={<span aria-hidden="true">📡</span>} title="Não consegui carregar o seu dia." description={loadErrorText(error)}
        action={<Button variant="primary" disabled={busy} onClick={() => void retry()}>{busy ? 'Tentando…' : 'Tentar de novo'}</Button>} />
    </div>
  );
}
