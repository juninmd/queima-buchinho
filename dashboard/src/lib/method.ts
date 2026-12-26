/** Separa o nome curto do método ("Bi-set") da instrução, que não cabe numa etiqueta de uma linha no celular. */
export function splitMethod(metodo: string): { name: string; detail: string } {
  const [, name, open, rest] = /^([^:(]+?)\s*([:(])\s*(.+)$/.exec(metodo) ?? [];
  if (!name) return { name: metodo, detail: '' };
  const detail = open === '(' ? rest.replace(')', '') : rest;
  return { name, detail: detail.charAt(0).toUpperCase() + detail.slice(1) };
}
