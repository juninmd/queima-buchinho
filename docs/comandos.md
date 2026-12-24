# Comandos do bot

Exemplo de uso: `/peso 78,5` registra o peso do dia. Saída não verificada: exige o bot rodando com `TELEGRAM_BOT_TOKEN`.

## 📋 Menu & Controle
- `/menu` | `/start` | `/progresso` — Abre o menu diário interativo de hábitos.
- `/help` — Exibe a lista de comandos e ajuda.
- `/agua` — Atalho para registrar ingestão de água.
- `/semana` — Exibe o relatório de progresso dos hábitos da semana corrente.
- `/relatorio` — Relatório consolidado do dia.
- `/cardapio` — Exibe a dieta/refeição recomendada para o dia atual.
- `/ficha` — Publica a **Ficha de Treino** de hoje (mesma que sai às 6h): imagens dos aparelhos, repetições, cargas e botões.
- `/hora` — Consulta o horário oficial de Brasília.
- `/app` — Envia o link do app e um teste de notificação (usa `APP_URL`).

## 💪 Treino & Streak
- `/checktreino` — Alterna o status do treino de hoje.
- `/cardio` — Alterna o status do cárdio de hoje.
- `/streak` — Exibe quantos dias seguidos você treinou sem falhar.
- `/reset` — Reseta os registros do dia atual.

## 📊 Registro de Métricas
- `/peso [valor]` — Registra seu peso em kg; aceita vírgula ou ponto (ex: `/peso 78,5`). Sem valor, abre botões com opções perto do último peso.
- `/altura <valor>` — Registra sua altura em cm (ex: `/altura 175`).
- `/passos <valor>` — Registra os passos acumulados no dia (ex: `/passos 10000` ou `/passos 10.000`).
- `/gordura <valor>` — Registra o percentual de gordura corporal (ex: `/gordura 14.5`).
- `/musculo <valor>` — Registra o percentual de massa muscular (ex: `/musculo 42.1`).
- Valor ambíguo (`82,5kg`, `1.234,5`) é recusado com um exemplo — nada é gravado pela metade.

## ✍️ Registro rápido (chat privado)
Frases curtas viram registro sem comando: `bebi 500ml`, `tomei 1,5l`, `pesei 82,5`. A resposta traz um botão **↩️ Desfazer**. `treinei` / `fiz cardio` pedem confirmação por botão. Negação ou pergunta (`não treinei`, `bebi 500ml?`) segue para a conversa com a Mika.

## ⏸️ Pausa
- `/pausar [dias]` — De 1 a 30 dias (padrão 1): sem lembretes nem cobranças, e a sequência de treinos fica congelada.
- `/voltar` — Retoma os lembretes antes do fim da pausa.

## 🎭 Diversão & Mídias
- `/motivar` — Solicita uma frase motivacional (ou um deboche) de voz da Mika.
- `/cantada` | `/xaveco` — Envia uma cantada nerd/maromba de academia.
- `/meme <termo>` — Busca um meme de academia (ou termo específico).
- `/sticker <termo>` — Busca um sticker relacionado ao termo.
- `/gif <termo>` — Envia um GIF do Giphy associado ao termo.
- `/instante <som>` — Toca um áudio divertido do MyInstants (ex: `/instante faustao-errou`).
