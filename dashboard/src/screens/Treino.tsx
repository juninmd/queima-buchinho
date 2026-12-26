import { Badge, Button, EmptyState } from '@juninmd/sonido';
import { useApp } from '../app/AppProvider';
import { ExerciseCard } from '../components/ExerciseCard';
import { Skeleton } from '../components/Skeleton';
import { splitMethod } from '../lib/method';
import { Header } from '../components/ui/Header';
import { Panel } from '../components/ui/Panel';

export function Treino() {
  const { today, ficha, sets, toggleSet, adjustLoad, finish, loadHistory } = useApp();
  const plan = ficha?.ficha;
  if (!ficha) return <Skeleton cards={4} />;
  if (!plan) {
    return (
      <>
        <Header subtitle={today?.weekday} title="Descanso" />
        <EmptyState icon={<span aria-hidden="true">😴</span>} title="Sem ficha hoje." description="Descanse: o músculo cresce fora da academia." />
      </>
    );
  }

  const method = splitMethod(plan.metodo);
  const trained = !!today?.trained || ficha.trained;
  const cardioDone = !!today?.cardioDone || ficha.cardioDone;
  const cardio = plan.exercicios[plan.exercicios.length - 1];
  const lifts = plan.exercicios.slice(0, -1);
  const total = lifts.reduce((a, e) => a + e.series, 0);
  const made = lifts.reduce((a, e) => a + Math.min(sets[e.key] ?? 0, e.series), 0);

  return (
    <>
      <Header subtitle={`${today?.weekday ?? ''} · ficha das 06:00`} title={plan.titulo}
        right={<Badge tone={made >= total ? 'success' : 'aqua'} aria-label={`${made} de ${total} séries`}>{made}/{total}</Badge>} />
      <p className="sub">{plan.foco}</p>
      <div className="chips-row">
        <Badge>{method.name}</Badge><Badge>cárdio depois</Badge>
        {plan.fase && <Badge tone="violet">Semana {plan.fase.semana}/4 · {plan.fase.nome} · bloco {plan.fase.bloco}</Badge>}
      </div>
      {method.detail && <p className="sub">{method.detail}.</p>}
      {plan.fase && <p className="sub">{plan.fase.dica}</p>}
      {lifts.map(e => (
        <ExerciseCard key={e.key} ex={e} done={sets[e.key] ?? 0} onSet={i => toggleSet(e.key, i)} onLoad={d => void adjustLoad(e.key, d)} progredir={!plan.fase?.deload} history={loadHistory[e.key]} />
      ))}
      {cardio && (
        <Panel as="article" aria-label="Cárdio">
          <h2>{cardio.nome}<Badge tone={cardioDone ? 'success' : 'neutral'}>{cardioDone ? 'feito' : 'pendente'}</Badge></h2>
          <p className="sub">{cardio.aparelho} · {cardio.reps}</p>
        </Panel>
      )}
      {/* Uma ação principal por vez: primeiro o treino, depois o cárdio. */}
      <div className="btns">
        <Button variant={trained ? 'secondary' : 'primary'} disabled={trained} onClick={() => void finish('treino')}>{trained ? 'Treino feito ✓' : 'Treinei'}</Button>
        <Button variant={trained && !cardioDone ? 'primary' : 'secondary'} disabled={cardioDone} onClick={() => void finish('cardio')}>{cardioDone ? 'Cárdio feito ✓' : 'Fiz o cárdio'}</Button>
      </div>
    </>
  );
}
