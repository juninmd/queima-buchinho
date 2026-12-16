import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !f.endsWith('.test.ts') ? [p] : [];
});

/** Componentes do Sonido importados no app (`Skeleton as X` conta como Skeleton; hooks não têm CSS). */
function usedComponents(): Set<string> {
  const used = new Set<string>();
  for (const f of files(SRC)) {
    for (const m of readFileSync(f, 'utf8').matchAll(/import\s*{([^}]*)}\s*from\s*'@juninmd\/sonido'/g)) {
      for (const name of m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0])) {
        if (/^[A-Z]/.test(name)) used.add(name.replace(/Provider$/, ''));
      }
    }
  }
  return used;
}

describe('CSS do Sonido', () => {
  it('importa o CSS de cada componente usado (sem ele o componente aparece sem estilo)', () => {
    const css = readFileSync(join(SRC, 'styles', 'sonido.css'), 'utf8');
    const imported = new Set([...css.matchAll(/sonido\/css\/(\w+)\.css/g)].map(m => m[1]));
    expect(imported.has('base')).toBe(true);
    const missing = [...usedComponents()].filter(c => !imported.has(c));
    expect(missing).toEqual([]);
  });
});

describe('Variáveis CSS do app', () => {
  it('só usa var(--x) que existe: token do Sonido (--sn-*) ou variável declarada no próprio app', () => {
    const all = (dir: string): string[] => readdirSync(dir).flatMap(f => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? all(p) : /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
    });
    const sources = all(SRC).map(f => readFileSync(f, 'utf8'));
    const declared = new Set(sources.flatMap(s => [...s.matchAll(/['"]?(--[\w-]+)['"]?\s*:/g)].map(m => m[1])));
    const used = new Set(sources.flatMap(s => [...s.matchAll(/var\((--[\w-]+)/g)].map(m => m[1])));
    // Uma variável que não existe deixa a propriedade inválida em silêncio (ex.: a linha da curva de carga sumia).
    const unknown = [...used].filter(v => !v.startsWith('--sn-') && !declared.has(v));
    expect(unknown).toEqual([]);
  });
});
