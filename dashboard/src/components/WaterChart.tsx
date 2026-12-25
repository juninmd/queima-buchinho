import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid, Cell } from 'recharts';
import type { DayPoint } from '../types';
import { fmt } from '../lib/number';
import { TOOLTIP_STYLE, formatChartDate } from './chartTheme';

export function WaterChart({ days, goalMl }: { days: DayPoint[]; goalMl: number }) {
  const data = days.map(d => ({ date: formatChartDate(d.date), agua: d.water }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
        <XAxis dataKey="date" fontSize={12} stroke="#64748b" />
        <YAxis fontSize={12} stroke="#64748b" tickFormatter={fmt} />
        <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${fmt(Number(v))} ml`, 'Água']} />
        <ReferenceLine y={goalMl} stroke="#38bdf8" strokeDasharray="4 4" label={{ value: 'meta', fontSize: 11, fill: '#38bdf8' }} />
        <Bar dataKey="agua" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.agua >= goalMl ? '#22c55e' : '#0ea5e9'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
