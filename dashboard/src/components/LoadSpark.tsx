import type { LoadPoint } from '../api/contract';

const W = 120;
const H = 32;
const PAD = 3;

/** Mini curva da carga ao longo das sessões. O último ponto é destacado. */
export function LoadSpark({ points, label }: { points: LoadPoint[]; label: string }) {
  if (points.length < 2) return null;
  const values = points.map(p => p.loadKg);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const xy = values.map((v, i): [number, number] => [
    PAD + (i * (W - 2 * PAD)) / (values.length - 1),
    H - PAD - ((v - min) / span) * (H - 2 * PAD),
  ]);
  const last = xy[xy.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" points={xy.map(p => p.join(',')).join(' ')} />
      <circle cx={last[0]} cy={last[1]} r="3" fill="var(--accent)" />
    </svg>
  );
}
