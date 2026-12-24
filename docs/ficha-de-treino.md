# Ficha de treino

O treino é **determinístico**: o split e os exercícios saem de
um catálogo curado (`src/features/ficha/`), e a IA escreve apenas a provocação da Mika — se o LLM
estiver fora, a ficha das 6h sai do mesmo jeito, sem provocação.

**Protocolo (queima de gordura):** multiarticular primeiro, repetição alta, descanso curto
(até 60 s nos dias de carga) e cárdio **depois** da musculação.

| Dia | Treino | Método | Cárdio |
|---|---|---|---|
| Segunda | Inferior A: Quadríceps | Séries tradicionais | Bicicleta, Z2 constante (25 min) |
| Terça | Superior A: Empurrar e Puxar Horizontal | Bi-set | Esteira, HIIT 1:2 (15 min) |
| Quarta | Metabólico A: Potência + Core | Circuito | Esteira, intervalado 1:1 (20 min) |
| Quinta | Superior B: Vertical + Ombro | Bi-set | Bicicleta, HIIT 30 s / 60 s (15 min) |
| Sexta | Inferior B: Posterior + Glúteo | Séries tradicionais | Esteira, caminhada inclinada 12% (30 min) |
| Sábado | Metabólico B: Superior + Core | Circuito | Esteira, trote leve Z2 (35 min) |
| Domingo | descanso | | |

**Mesociclo de 4 semanas:** adaptação, acúmulo e intensificação (uma série a mais nos dois primeiros
exercícios) e deload, com metade das séries. A cada mesociclo, os blocos A e B alternam a variação dos exercícios (`src/features/ficha/periodization.ts`).

**Botões do card:** `🏋️ Treinei` grava em `workout_logs` + hábito `treino` (streak, `/relatorio` e
dashboard continuam corretos), `🏃 Fiz o cárdio` grava o hábito `cardio`, e `⚖️ Ajustar carga` abre
a lista de exercícios e o seletor de ±2,5/±5 kg.

**Tabelas** (criadas por `bun run migrate`):

- `exercise_loads` — carga por exercício e usuário; é ela que faz a progressão de carga.
- `ficha_sessions` — ficha entregue no dia (JSONB) e se treino/cárdio foram concluídos.

Imagens: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (domínio público, CDN do
GitHub); todas as URLs do catálogo foram verificadas em 200 na geração.
