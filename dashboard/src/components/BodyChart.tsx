import { useEffect, useState } from 'react';
import { EmptyState } from '@juninmd/sonido';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../api/client';
import type { BodyPoint, BodyType } from '../api/contract';
import { Seg } from './ui/Seg';
import { loadErrorText } from '../lib/loadError';
import { fmtDecimal, fmtDelta, fmtKg } from '../lib/number';
import { TOOLTIP_STYLE, formatChartDate } from './chartTheme';

const TYPES: Record<BodyType, { label: string; unit: string }> = {
  body_fat: { label: 'Gordura', unit: '%' },
  muscle_mass: { label: 'Músculo', unit: '%' },
  weight: { label: 'Peso', unit: 'kg' },
};
type Days = '30' | '90';

/** Evolução das medidas corporais que a pessoa já registra, não só o último valor. */
export function BodyChart() {
  const [type, setType] = useState<BodyType>('body_fat');
  const [days, setDays] = useState<Days>('30');
  const [points, setPoints] = useState<BodyPoint[] | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setPoints(null);
    setError(null);
    api.body(type, Number(days))
      .then(r => { if (active) setPoints(r.points); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [type, days]);

  const { label, unit } = TYPES[type];
  const data = (points ?? []).map(p => ({ date: formatChartDate(p.date), valor: p.value }));
  const delta = data.length >= 2 ? data[data.length - 1].valor - data[0].valor : null;

  return (
    <section className="chart-block" aria-label="Composição corporal">
      <h3>Composição corporal</h3>
      <Seg label="Medida" value={type} onChange={setType} options={(Object.keys(TYPES) as BodyType[]).map(k => ({ value: k, label: TYPES[k].label }))} />
      <Seg label="Período" value={days} onChange={setDays} options={[{ value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} />
      {error ? (
        <EmptyState icon={<span aria-hidden="true">📉</span>} title="Não consegui carregar as medidas." description={loadErrorText(error)} />
      ) : points && data.length < 2 ? (
        <EmptyState icon={<span aria-hidden="true">📏</span>} title={`Poucos registros de ${label.toLowerCase()}.`} description="Registre em Medidas para ver a curva." />
      ) : (
        <>
          <p className="sub" aria-live="polite">{delta === null ? 'Carregando…' : `${fmtDelta(delta)} ${unit} no período`}</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
              {/* Primeira e última data sempre com rótulo; eixo Y estreito deixa espaço para as datas. */}
              <XAxis dataKey="date" fontSize={12} stroke="#64748b" interval="preserveStartEnd" minTickGap={8} padding={{ left: 8, right: 8 }} />
              <YAxis domain={['dataMin - 1', 'dataMax + 1']} fontSize={12} stroke="#64748b" width={44} tickFormatter={fmtDecimal} />
              <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${fmtKg(Number(v))} ${unit}`, label]} />
              <Line type="monotone" dataKey="valor" stroke="#22c55e" strokeWidth={2} dot={{ r: 3, fill: '#22c55e', strokeWidth: 0 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
    </section>
  );
}
