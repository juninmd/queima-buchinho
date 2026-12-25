/** Motivo, em português, de o dia não ter carregado. `error` é a mensagem de `ApiError` ou `NetworkError`. */
export function loadErrorText(error: string): string {
  if (/HTTP 503/.test(error)) return 'O banco de dados do bot está fora do ar. Seus registros continuam lá; tente de novo em instantes.';
  if (/HTTP 40[13]/.test(error)) return 'O login venceu: entre de novo em Ajustes.';
  if (error === 'network') return 'O bot não respondeu. Confira a conexão e tente de novo.';
  return `Erro: ${error}`;
}
