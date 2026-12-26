import type { CSSProperties } from 'react';
import { Button } from '@juninmd/sonido';
import type { useRest } from '../app/useRest';
import { clock } from '../lib/rest';

type Props = Pick<ReturnType<typeof useRest>, 'rest' | 'left' | 'running' | 'extend'> & { onClose: () => void };

/** Barra presa ao pé da ficha: quanto falta de descanso e o que vem depois. */
export function RestTimer({ rest, left, running, extend, onClose }: Props) {
  if (!rest) return null;
  const title = running ? 'Descanse' : rest.direct ? 'Sem descanso, vai direto' : 'Acabou o descanso';
  return (
    <aside className={`rest ${running ? '' : 'rest--done'}`} aria-label="Descanso"
      style={{ '--left': rest.totalMs ? left / rest.totalMs : 0 } as CSSProperties}>
      {!rest.direct && <div className="rest__time" role="timer" aria-live="off">{clock(left)}</div>}
      <div className="rest__text" role="status">
        <b>{title}</b>
        <span>{rest.next}</span>
      </div>
      {running && <Button size="sm" variant="secondary" aria-label="Somar 15 segundos" onClick={() => extend(15_000)}>+15 s</Button>}
      <Button size="sm" variant={running ? 'ghost' : 'primary'} onClick={onClose}>{running ? 'Pular' : 'Vamos'}</Button>
    </aside>
  );
}
