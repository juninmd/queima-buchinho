/** Tooltip do recharts com as cores do tema do Sonido: acompanha claro e escuro sem cor fixa. */
export const TOOLTIP_STYLE = {
  contentStyle: {
    background: 'var(--sn-color-surface-2)',
    border: '1px solid var(--sn-color-border)',
    borderRadius: 12,
    fontSize: 13,
    color: 'var(--sn-color-text)',
    boxShadow: 'var(--sn-shadow-lift)',
  },
  labelStyle: { color: 'var(--sn-color-text-dim)' },
  itemStyle: { color: 'var(--sn-color-text)' },
  cursor: { fill: 'color-mix(in oklab, var(--sn-color-text) 6%, transparent)', stroke: 'var(--sn-color-border)' },
};

export function formatChartDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}
