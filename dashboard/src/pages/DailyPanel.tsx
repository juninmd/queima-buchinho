import { useEffect, useState } from 'react';
import { Button, EmptyState } from '@juninmd/sonido';
import { api } from '../api/client';
import { StatCard } from '../components/StatCard';
import { MikaAnalysis } from '../components/MikaAnalysis';
import { Skeleton } from '../components/Skeleton';
import { loadErrorText } from '../lib/loadError';
import { fmt, fmtDelta, fmtKg } from '../lib/number';
import type { DailyProgress } from '../types';

export function DailyPanel({ onRetry }: { onRetry: () => void }) {
  const [data, setData] = useState<DailyProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getDaily().then(setData).catch(e => setError(e.message));
  }, []);

  if (error) return <EmptyState icon={<span aria-hidden="true">📉</span>} title="Não consegui carregar o relatório." description={loadErrorText(error)}
    action={<Button variant="primary" onClick={onRetry}>Tentar de novo</Button>} />;
  if (!data) return <Skeleton cards={5} />;

  const habitsPct = data.habitsTotal ? Math.round((data.habitsCompleted / data.habitsTotal) * 100) : 0;
  const waterPct = Math.round((data.water / data.waterGoalMl) * 100);
  const weightTrend = data.weight === null ? 'neutral' : data.weightDiff < 0 ? 'good' : data.weightDiff > 0 ? 'bad' : 'neutral';

  return (
    <>
      <section className="stat-grid" aria-label="Resumo de hoje">
        <StatCard
          emoji="💧"
          label="Água hoje"
          value={`${fmt(data.water)} ml`}
          hint={`meta: ${fmt(data.waterGoalMl)} ml`}
          trend={waterPct >= 100 ? 'good' : waterPct >= 50 ? 'neutral' : 'bad'}
          progressPct={waterPct}
        />
        <StatCard
          emoji="⚖️"
          label="Peso"
          value={data.weight ? `${fmtKg(data.weight)} kg` : '—'}
          hint={data.weight ? `${fmtDelta(data.weightDiff)} kg desde o início` : 'sem registro hoje'}
          trend={weightTrend}
        />
        <StatCard emoji="💪" label="Treino hoje" value={data.trained ? 'Feito' : 'Pendente'} trend={data.trained ? 'good' : 'bad'} />
        <StatCard emoji="🔥" label="Streak" value={`${data.streak} dia${data.streak === 1 ? '' : 's'}`} trend={data.streak >= 3 ? 'good' : 'neutral'} />
        <StatCard
          emoji="📋"
          label="Hábitos"
          value={`${data.habitsCompleted}/${data.habitsTotal}`}
          hint={`${habitsPct}% concluído hoje`}
          trend={habitsPct >= 80 ? 'good' : habitsPct >= 40 ? 'neutral' : 'bad'}
          progressPct={habitsPct}
        />
      </section>

      <MikaAnalysis range="daily" />
    </>
  );
}
