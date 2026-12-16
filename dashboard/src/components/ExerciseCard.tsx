import { useState } from 'react';
import { Button } from '@juninmd/sonido';
import type { FichaExercise, LoadHistory } from '../api/contract';
import { LoadSpark } from './LoadSpark';
import { fmtKg } from '../lib/number';
import { Icon } from './ui/Icon';
import { Panel } from './ui/Panel';

const DELTAS = [-5, -2.5, 2.5, 5];

interface Props {
  ex: FichaExercise;
  done: number;
  onSet: (index: number) => void;
  onLoad: (delta: number) => void;
  /** Falso no deload: semana de recuperação não sobe carga. */
  progredir?: boolean;
  /** Cargas anteriores do exercício, quando já existem. */
  history?: LoadHistory;
}

export function ExerciseCard({ ex, done, onSet, onLoad, progredir = true, history }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <Panel as="article" className="ex" aria-label={ex.nome}>
      <div className="tile">
        {imgFailed || !ex.img ? <Icon name="treino" /> : <img src={ex.img} alt={ex.aparelho} loading="lazy" onError={() => setImgFailed(true)} />}
      </div>
      <div>
        <h3>{ex.nome}</h3>
        <p className="sub">{ex.aparelho} · {ex.series} × {ex.reps} · {ex.descansoS} s</p>
        <div className="dots">
          {Array.from({ length: ex.series }, (_, i) => (
            <button key={i} type="button" aria-label={`Série ${i + 1}`} aria-pressed={i < done} onClick={() => onSet(i)}><Icon name="check" /><span aria-hidden="true">{i + 1}</span></button>
          ))}
        </div>
      </div>
      {ex.cargaKg !== null && (
        <div className="stepper">
          {DELTAS.slice(0, 2).map(d => <Button key={d} variant="secondary" aria-label={`Diminuir ${fmtKg(-d)} kg`} onClick={() => onLoad(d)}>{fmtKg(d)}</Button>)}
          <b aria-live="polite">{fmtKg(ex.cargaKg)} kg</b>
          {DELTAS.slice(2).map(d => <Button key={d} variant="secondary" aria-label={`Aumentar ${fmtKg(d)} kg`} onClick={() => onLoad(d)}>+{fmtKg(d)}</Button>)}
        </div>
      )}
      {history && history.points.length >= 2 && history.recordKg !== null && (
        <div className="load-history">
          <LoadSpark points={history.points} label={`Carga de ${ex.nome} nas últimas ${history.points.length} sessões`} />
          <span className="sub">
            {ex.cargaKg !== null && ex.cargaKg >= history.recordKg ? '🏆 ' : ''}Recorde {fmtKg(history.recordKg)} kg
          </span>
        </div>
      )}
      {progredir && ex.cargaKg !== null && ex.incrementoKg && (
        <Button variant="secondary" className="ex__progress" onClick={() => onLoad(ex.incrementoKg!)}>
          Bati o topo da faixa · progredir +{fmtKg(ex.incrementoKg)} kg
        </Button>
      )}
    </Panel>
  );
}
