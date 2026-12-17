import { Button, EmptyState } from '@juninmd/sonido';
import { useApp } from '../app/AppProvider';
import { Header } from '../components/ui/Header';
import { Icon } from '../components/ui/Icon';
import { Panel } from '../components/ui/Panel';
import { Ring } from '../components/ui/Ring';
import { MikaAnalysis } from '../components/MikaAnalysis';
import { WaterCard } from '../components/WaterCard';
import { QuickLog } from '../components/QuickLog';
import { Skeleton } from '../components/Skeleton';
import { fmtKg } from '../lib/number';

export function Hoje() {
  const { today, error, go, ficha, diet, toggleHabit, refresh } = useApp();
  if (!today) {
    return error ? (
      <EmptyState icon={<span aria-hidden="true">📡</span>} title="Não consegui carregar o seu dia." description={`Erro: ${error}`}
        action={<Button variant="primary" onClick={() => void refresh()}>Tentar de novo</Button>} />
    ) : <Skeleton cards={4} />;
  }

  const done = today.habitDefs.filter(h => today.habits[h.key]).length;
  const plan = ficha?.ficha;
  const nextMeal = diet?.meals.find(m => !today.habits[m.key]);
  const mealLabel = today.habitDefs.find(h => h.key === nextMeal?.key)?.label;

  return (
    <>
      <Header subtitle={today.weekday} title="Hoje"
        right={<Button size="icon" variant="secondary" aria-label="Abrir ajustes" onClick={() => go('ajustes')}><Icon name="gear" /></Button>} />
      {today.pauseUntil && (
        <Panel className="panel--warn" aria-label="Pausa">
          <h2>Pausa ativa até {today.pauseUntil.split('-').reverse().slice(0, 2).join('/')}</h2>
          <p className="sub">Sem lembretes. Sequência congelada.</p>
        </Panel>
      )}
      <Panel className="hero" aria-label="Resumo do dia">
        <Ring done={done} total={today.habitDefs.length} />
        <div className="stats">
          <div className="stat"><b>{today.streak} {today.streak === 1 ? 'dia' : 'dias'}</b><span>sequência de treino</span></div>
          <div className="stat"><b>{today.weight ? `${fmtKg(today.weight)} kg` : '—'}</b><span>{today.weight ? 'peso atual' : 'sem peso registrado'}</span></div>
        </div>
      </Panel>
      <QuickLog />
      <MikaAnalysis range="daily" />
      <WaterCard />
      <Panel aria-label="Treino de hoje">
        <h2>Treino de hoje <small>{plan ? `${plan.exercicios.length - 1} exercícios + cárdio` : 'descanso'}</small></h2>
        {plan ? (
          <>
            <div className={`row ${today.trained ? 'done' : ''}`}><span className="em" aria-hidden="true">{plan.emoji}</span>
              <span className="grow">{plan.titulo}<small className="sub">{plan.foco}</small></span><span className="tick"><Icon name="check" /></span></div>
            <Button variant={today.trained ? 'secondary' : 'primary'} onClick={() => go('treino')}>{today.trained ? 'Ver ficha' : 'Abrir ficha'}</Button>
          </>
        ) : <p className="sub">Hoje é descanso. Vá dormir.</p>}
      </Panel>
      {nextMeal && (
        <Panel className="meal" aria-label="Próxima refeição">
          <h2>Próxima refeição <small>{mealLabel}</small></h2><p>{nextMeal.text}</p>
          <Button variant="secondary" onClick={() => void toggleHabit(nextMeal.key, true)}>Marcar como feita</Button>
        </Panel>
      )}
    </>
  );
}
