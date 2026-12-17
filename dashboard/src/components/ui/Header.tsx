import type { ReactNode } from 'react';

/** Título da aba com uma linha de contexto embaixo (dia, contagem) e uma ação opcional à direita. */
export function Header({ subtitle, title, right }: { subtitle?: string; title: string; right?: ReactNode }) {
  return (
    <header className="top">
      <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      {right}
    </header>
  );
}
