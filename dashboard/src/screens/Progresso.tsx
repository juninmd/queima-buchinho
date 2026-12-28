import { Fragment, useState } from 'react';
import { Header } from '../components/ui/Header';
import { Seg } from '../components/ui/Seg';
import { BodyChart } from '../components/BodyChart';
import { SleepCard } from '../components/SleepCard';
import { MeasuresForm } from '../components/MeasuresForm';
import { DailyPanel } from '../pages/DailyPanel';
import { RangePanel } from '../pages/RangePanel';

type View = 'daily' | 'weekly' | 'monthly';

export function Progresso() {
  const [view, setView] = useState<View>('weekly');
  // Trocar a chave remonta os blocos: um toque busca o relatório, o sono e as medidas de novo.
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(n => n + 1);
  return (
    <>
      <Header subtitle="Relatório com a Mika" title="Progresso" />
      <Seg label="Período" value={view} onChange={setView}
        options={[{ value: 'daily', label: 'Hoje' }, { value: 'weekly', label: '7 dias' }, { value: 'monthly', label: '30 dias' }]} />
      <Fragment key={attempt}>
        {view === 'daily' ? <DailyPanel onRetry={retry} /> : <RangePanel range={view} onRetry={retry} />}
        <SleepCard />
        <BodyChart />
      </Fragment>
      <MeasuresForm />
    </>
  );
}
