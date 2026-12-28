import { useEffect, useState } from 'react';
import { Button, EmptyState } from '@juninmd/sonido';
import { api } from '../api/client';
import { StatCard } from '../components/StatCard';
import { MikaAnalysis } from '../components/MikaAnalysis';
import { Skeleton } from '../components/Skeleton';
import { WeightChart } from '../components/WeightChart';
import { WaterChart } from '../components/WaterChart';
import { HabitsChart } from '../components/HabitsChart';
import { WorkoutCalendar } from '../components/WorkoutCalendar';
import { Panel } from '../components/ui/Panel';
import { loadErrorText } from '../lib/loadError';
import { fmt, fmtDelta, fmtKg } from '../lib/number';
import type { RangeProgress } from '../types';

export function RangePanel({ range, onRetry }: { range: 'weekly' | 'monthly'; onRetry: () => void }) {
  const [data, setData] = useState<RangeProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    const fetcher = range === 'weekly' ? api.getWeekly : api.getMonthly;
    fetcher()
      .then(d => { if (active) setData(d); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [range]);

  if (error) return <EmptyState icon={<span aria-hidden="true">📉</span>} title="Não consegui carregar o relatório." description={loadErrorText(error)}
    action={<Button variant="primary" onClick={onRetry}>Tentar de novo</Button>} />;
  if (!data) return <Skeleton cards={4} />;

  const weightDelta = data.weightStart !== null && data.weightEnd !== null
    ? data.weightEnd - data.weightStart
    : null;
  const workoutPct = data.days.length ? Math.round((data.workoutsTrained / data.days.length) * 100) : 0;

  return (
    <>
      <section className="stat-grid" aria-label="Resumo do período">
        <StatCard
          emoji="💪"
          label="Treinos"
          value={`${data.workoutsTrained}/${data.days.length}`}
          trend={workoutPct >= 70 ? 'good' : workoutPct >= 40 ? 'neutral' : 'bad'}
          progressPct={workoutPct}
        />
        <StatCard emoji="💧" label="Média de água" value={`${fmt(data.avgWater)} ml`} hint="por dia" trend={data.avgWater >= data.waterGoalMl ? 'good' : data.avgWater >= data.waterGoalMl * 0.6 ? 'neutral' : 'bad'} />
        <StatCard
          emoji="📋"
          label="Hábitos"
          value={`${data.habitsAvgPct}%`}
          hint="média de conclusão"
          trend={data.habitsAvgPct >= 80 ? 'good' : data.habitsAvgPct >= 40 ? 'neutral' : 'bad'}
          progressPct={data.habitsAvgPct}
        />
        <StatCard
          emoji="⚖️"
          label="Evolução do peso"
          value={weightDelta === null ? '—' : `${fmtDelta(weightDelta)} kg`}
          hint={data.weightStart && data.weightEnd ? `${fmtKg(data.weightStart)} kg → ${fmtKg(data.weightEnd)} kg` : 'sem registros suficientes'}
          trend={weightDelta === null ? 'neutral' : weightDelta < 0 ? 'good' : weightDelta > 0 ? 'bad' : 'neutral'}
        />
      </section>

      <MikaAnalysis range={range} />

      <Panel aria-label="Evolução do peso">
        <h2>Evolução do peso</h2>
        <WeightChart days={data.days} />
      </Panel>

      <Panel aria-label="Ingestão de água">
        <h2>Ingestão de água</h2>
        <WaterChart days={data.days} goalMl={data.waterGoalMl} />
      </Panel>

      <Panel aria-label="Conclusão de hábitos">
        <h2>Conclusão de hábitos</h2>
        <HabitsChart days={data.days} />
      </Panel>

      <Panel aria-label="Treinos no período">
        <h2>Treinos no período</h2>
        <WorkoutCalendar days={data.days} />
      </Panel>
    </>
  );
}
