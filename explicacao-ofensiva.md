# Explicação Ofensiva

Este documento registra o que foi implementado no sistema de ofensiva (dias seguidos de oração), incluindo frontend, banco, webhooks, ajustes de fluxo, validações e publicação.

## 1) Objetivo da funcionalidade

Implementar gamificação de oração com foco em:

- exibir celebração quando a pessoa marca que orou;
- mostrar dias seguidos de oração e últimos 7 dias marcados;
- incluir nome do usuário na mensagem de parabéns;
- abrir ranking dos irmãos após o botão "Glória a Deus!";
- mostrar mensagem de conquista alcançada e próxima meta;
- enviar webhook quando uma conquista de streak for alcançada.

## 2) Fluxo principal entregue

Fluxo final de experiência:

1. usuário marca oração (nos fluxos suportados);
2. abre modal de celebração com streak e semana;
3. usuário clica em "Glória a Deus!";
4. abre ranking top 10 de dias seguidos;
5. usuário clica em "Ver minha conquista";
6. abre mensagem de conquista:
   - conquista alcançada;
   - próxima conquista;
   - o que falta para alcançar.

## 3) Frontend implementado

### 3.1 Novo componente de celebração/ranking/conquista

Arquivo:

- `src/components/PrayerStreakCelebration.tsx`

Evolução aplicada:

- etapa 1: celebração de dias seguidos;
- etapa 2: ranking após "Glória a Deus!";
- etapa 3: tela de conquista após ranking;
- tratamento de erro do ranking com mensagem clara quando função SQL não existir no banco.

### 3.2 Fontes de dados de semana/streak

Arquivo:

- `src/lib/prayer-data.ts`

Adicionado:

- `PrayerWeekDay`;
- `fetchUserPrayerWeek(userId)` para montar últimos 7 dias no fuso local.

### 3.3 Fluxos que passaram a abrir celebração

Abertura de celebração integrada em:

- `src/pages/Checkin.tsx`;
- `src/components/MobileTabBar.tsx` (botão central "Orar");
- `src/pages/Dashboard.tsx`;
- `src/pages/Torre.tsx` (fluxo slot -> "Orou" no desktop/web).

### 3.4 Versão exibida no app

Atualizado:

- `src/lib/app-version.ts` -> `APP_VERSION = "1.5.2"`.

## 4) Banco de dados (SQL) implementado

### 4.1 Ranking de ofensividade

Arquivo:

- `supabase/_pending_apply/2026_06_26_prayer_streak_ranking.sql`

Cria função:

- `public.get_prayer_streak_ranking(limit_n integer default 10)`

Retorna top N por streak atual (nome + dias).

### 4.2 Webhook de conquista

Arquivo:

- `supabase/_pending_apply/2026_06_26_notify_achievement_webhook.sql`

Recursos criados:

- chave em `app_settings`:
  - `webhook_conquistas_url` (aponta para `https://webhook.autozapx.com/webhook/conquistas`);
- tabela de deduplicação:
  - `achievement_webhook_logs` (evita reenvio da mesma conquista por usuário);
- trigger em `prayer_logs`:
  - calcula streak local;
  - identifica marcos (3, 7, 14, 21, 30, 60, 100, 180, 365);
  - envia webhook com nome, whatsapp, conquista e metadados.

## 5) Erros encontrados e correções

### 5.1 Ranking não aparecia ao clicar em "Glória a Deus!"

Causa:

- função SQL de ranking ainda não aplicada no Supabase.

Correção:

- frontend passou a exibir erro explícito no modal;
- migration de ranking criada para aplicação no banco.

### 5.2 Erro SQL ao criar trigger de webhook

Erro:

- `syntax error at or near "desc"`.

Causa:

- uso de alias reservado (`desc`) em SQL.

Correção:

- alias renomeado para `descricao`.

### 5.3 Erro ao registrar oração ("Não foi possível registrar a oração")

Erro real identificado:

- `column reference "milestone_days" is ambiguous`.

Causa:

- conflito entre variável e coluna no trigger SQL.

Correção:

- variáveis renomeadas para `v_milestone_*`.

## 6) Testes e validação executados

- build rodado em múltiplas etapas:
  - `npm run build` com sucesso após ajustes;
- teste de reprodução de erro via inserção direta em `prayer_logs`;
- verificação de RPC de ranking (`get_prayer_streak_ranking`);
- criação e uso de usuário de teste;
- limpeza repetida de logs de oração do usuário de teste para retestes;
- configuração do usuário de teste com streak de 2 dias para testar "Primeira fagulha".

## 7) Git e publicação

- branch de trabalho: `ofensividade`;
- commits realizados na branch;
- push para remoto;
- merge em `main` e push do merge;
- bump de versão para `1.5.2`.

## 8) Pendências operacionais

Para funcionamento completo em produção, é necessário garantir execução das migrations `_pending_apply` no Supabase:

- `2026_06_26_prayer_streak_ranking.sql`
- `2026_06_26_notify_achievement_webhook.sql`

Sem essas migrations:

- ranking não carrega;
- webhook de conquista não dispara;
- trigger pode impactar insert se houver SQL inconsistente.

## 9) Resumo final

A ofensiva foi expandida de uma simples confirmação para uma jornada completa:

- celebração;
- ranking comunitário;
- progressão de conquistas;
- automação de notificação externa por webhook.

O fluxo agora está conectado aos principais pontos de marcação de oração no app (mobile e desktop/web).
