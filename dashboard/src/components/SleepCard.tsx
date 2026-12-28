import { useEffect, useState, type CSSProperties } from 'react';
import { api } from '../api/client';
import type { SleepProgress } from '../api/contract';
import { loadErrorText } from '../lib/loadError';
import { formatChartDate } from './chartTheme';
import { Panel } from './ui/Panel';

const fmtH = (h: number): string => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')} min`;
const MAX_H = 10;

/** Horas dormidas, calculadas a partir de "Fui dormir" e "Acordei" marcados em Hábitos. */
export function SleepCard() {
  const [data, setData] = useState<SleepProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => { api.sleep(7).then(setData).catch(e => setError(e.message)); }, []);
  if (error) return <Panel aria-label="Sono"><h2>Sono</h2><p className="sub">{loadErrorText(error)}</p></Panel>;
  if (!data) return null;

  const night = picked === null ? null : data.nights[picked];
  return (
    <Panel aria-label="Sono">
      <h2>Sono <small>{data.avgHours === null ? 'últimos 7 dias' : `média ${fmtH(data.avgHours)}`}</small></h2>
      {data.nights.length === 0 ? (
        <p className="sub">Marque “Fui dormir” e “Acordei” em Hábitos. O app soma as horas sozinho.</p>
      ) : (
        <>
          <div className="sleep-bars">
            {data.nights.map((n, i) => (
              <button key={n.date} type="button" aria-pressed={picked === i} onClick={() => setPicked(picked === i ? null : i)}
                aria-label={`${formatChartDate(n.date)}: ${fmtH(n.hours)}`} style={{ '--h': `${Math.min(n.hours / MAX_H, 1) * 100}%` } as CSSProperties} />
            ))}
          </div>
          <p className="sub" aria-live="polite">{night ? `${formatChartDate(night.date)}: ${fmtH(night.hours)}` : 'Toque numa barra para ver a noite.'}</p>
        </>
      )}
    </Panel>
  );
}
