import { useState } from 'react';
import { Badge, Button, EmptyState } from '@juninmd/sonido';
import { useApp } from '../app/AppProvider';
import { Header } from '../components/ui/Header';
import { Icon } from '../components/ui/Icon';
import { Panel } from '../components/ui/Panel';
import { Seg } from '../components/ui/Seg';
import { DayUnavailable } from '../components/DayUnavailable';
import type { HabitCategory } from '../api/contract';

const CATS: Record<HabitCategory, string> = { fitness: 'Fitness', nutrition: 'Nutrição', wellness: 'Bem-estar' };
type View = 'habitos' | 'cardapio';

export function Habitos() {
  const { today, diet, toggleHabit, resetWorkout } = useApp();
  const [view, setView] = useState<View>('habitos');
  const [confirm, setConfirm] = useState(false);
  if (!today) return <DayUnavailable />;

  const defs = today.habitDefs;
  const done = defs.filter(h => today.habits[h.key]).length;
  const pct = defs.length ? Math.round((done / defs.length) * 100) : 0;

  return (
    <>
      <Header subtitle={`${done} de ${defs.length} feitos hoje`} title="Hábitos"
        right={<Badge tone={pct >= 70 ? 'success' : 'warning'}>{pct}%</Badge>} />
      <Seg label="Seção" value={view} onChange={setView} options={[{ value: 'habitos', label: 'Hábitos' }, { value: 'cardapio', label: 'Cardápio' }]} />
      {view === 'habitos' ? (
        <>
          {(Object.keys(CATS) as HabitCategory[]).map(cat => (
            <section key={cat} className="group" aria-labelledby={`cat-${cat}`}>
              <h2 id={`cat-${cat}`}>{CATS[cat]}</h2>
              {defs.filter(h => h.category === cat).map(h => (
                <button key={h.key} className={`row ${today.habits[h.key] ? 'done' : ''}`} aria-pressed={!!today.habits[h.key]}
                  onClick={() => void toggleHabit(h.key, !today.habits[h.key])}>
                  <span className="em" aria-hidden="true">{h.emoji}</span><span className="grow">{h.label}</span><span className="tick"><Icon name="check" /></span>
                </button>
              ))}
            </section>
          ))}
          <Button variant={confirm ? 'danger' : 'ghost'}
            onClick={() => { if (confirm) { void resetWorkout(); setConfirm(false); } else setConfirm(true); }}>
            {confirm ? 'Toque de novo para zerar o treino' : 'Zerar o treino de hoje'}
          </Button>
        </>
      ) : (
        <>
          <p className="sub">{diet?.day ?? today.weekday} · plano de queima de gordura</p>
          {diet?.meals.map(m => {
            const def = defs.find(h => h.key === m.key);
            const isDone = !!today.habits[m.key];
            return (
              <Panel as="article" key={m.key} className="meal">
                <h2><span>{def?.emoji} {def?.label}</span><Badge tone={isDone ? 'success' : 'neutral'}>{isDone ? 'feita' : 'pendente'}</Badge></h2>
                <p>{m.text}</p>
                <Button variant={isDone ? 'ghost' : 'primary'} onClick={() => void toggleHabit(m.key, !isDone)}>{isDone ? 'Desmarcar' : 'Marcar como feita'}</Button>
              </Panel>
            );
          }) ?? (
            <EmptyState
              icon={<span aria-hidden="true">🍽️</span>}
              title="Cardápio indisponível offline."
              description="Conecte para ver o plano do dia."
            />
          )}
        </>
      )}
    </>
  );
}
