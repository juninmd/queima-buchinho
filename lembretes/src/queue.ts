/** Fila offline: ações feitas sem rede ficam guardadas e são reenviadas na próxima sincronização. */
export type Op = { t: 'habit'; key: string; done: boolean } | { t: 'water'; ml: number; id?: string };
const KEY = 'qb.lembretes.queue';
const MAX = 200;

export function loadQueue(): Op[] {
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Op[]; return Array.isArray(q) ? q : []; } catch { return []; }
}
const save = (q: Op[]): void => { try { localStorage.setItem(KEY, JSON.stringify(q.slice(-MAX))); } catch { /* sem storage */ } };
export const enqueue = (op: Op): void => save([...loadQueue(), op]);

/** Envia em ordem; para na primeira falha transitória e mantém o resto. Falha permanente (`drop`) descarta só
 *  aquela ação, para uma ação inválida não travar a fila para sempre. Devolve quantas foram enviadas. */
export async function flushQueue(send: (op: Op) => Promise<void>, drop: (e: unknown) => boolean = () => false): Promise<number> {
  const q = loadQueue();
  let sent = 0, i = 0;
  for (; i < q.length; i++) {
    try { await send(q[i]); sent++; } catch (e) { if (!drop(e)) break; }
  }
  save(q.slice(i));
  return sent;
}
export const clearQueue = (): void => { try { localStorage.removeItem(KEY); } catch { /* sem storage */ } };
