/** Texto da faixa do topo. `error` é a falha da última atualização (ver `ApiError`). */
export function pendingBanner(online: boolean, pending: number, error: string | null): string {
  if (!online) return `Sem conexão${pending ? ` · ${pending} na fila` : ''}`;
  if (error === null) return `Sincronizando ${pending} ação(ões)…`;
  const why = /HTTP 40[13]/.test(error) ? 'O login venceu: entre de novo em Ajustes.' : 'O bot não respondeu; tento de novo sozinho.';
  return `${pending} registro(s) guardado(s) neste aparelho. ${why}`;
}
