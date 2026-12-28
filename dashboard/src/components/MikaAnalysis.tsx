import { useEffect, useRef, useState } from 'react';
import { Button, EmptyState, Skeleton } from '@juninmd/sonido';
import { api } from '../api/client';
import { loadErrorText } from '../lib/loadError';
import type { DashboardAnalysis, DashboardRange } from '../types';
import { Panel } from './ui/Panel';

export function MikaAnalysis({ range }: { range: DashboardRange }) {
  const [data, setData] = useState<DashboardAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = (refresh: boolean) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    api.getAnalysis(range, refresh)
      .then(d => { if (id === requestId.current) setData(d); })
      .catch(e => { if (id === requestId.current) setError(e.message); })
      .finally(() => { if (id === requestId.current) setLoading(false); });
  };

  useEffect(() => { load(false); return () => { requestId.current++; }; }, [range]);

  return (
    <Panel aria-label="Análise da Mika">
      <div className="mika-head">
        <span className="avatar" aria-hidden="true">M</span>
        <div>
          <h2>Análise da Mika</h2>
          <p className="sub">{loading ? 'Pensando…' : error ? 'Sem análise agora' : data?.fallback ? 'Modo offline' : 'Gerada por IA'}</p>
        </div>
        <Button size="icon" variant="ghost" onClick={() => load(true)} disabled={loading} aria-label="Gerar nova análise" title="Gerar nova análise">
          <span aria-hidden="true">↻</span>
        </Button>
      </div>

      {loading && <Skeleton label="A Mika está pensando." rows={3} />}
      {!loading && error && (
        <EmptyState
          icon={<span aria-hidden="true">⚠️</span>}
          title="A análise não veio."
          description={loadErrorText(error)}
          action={<Button variant="secondary" onClick={() => load(true)}>Tentar de novo</Button>}
        />
      )}
      {!loading && !error && data && <p className="mika-msg">{data.message}</p>}
    </Panel>
  );
}
