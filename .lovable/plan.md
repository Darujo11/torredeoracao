## Painel de engajamento no Dashboard

Adicionar um novo card de **Engajamento** no `/dashboard` com KPIs por período (Hoje / 7d / 30d / Total) + gráfico de tendência dos últimos 30 dias, cobrindo: curtidas (recebidas e enviadas), orações (recebidas e enviadas como apoio), comentários (recebidos e enviados), pedidos publicados, ofensiva (streak) e dias ativos.

### 1. Camada de dados — `src/lib/prayer-data.ts`

Nova função `fetchEngagementMetrics(userId: string)`:

- Lê em paralelo (apenas colunas `created_at` filtradas por usuário/autor):
  - `prayer_request_likes` enviadas → `where user_id = me`
  - `prayer_request_likes` recebidas → join via `request_id` em `prayer_requests` cujo `author_id = me`
  - `request_supporters` enviadas → `where user_id = me`
  - `request_supporters` recebidas → idem (autor = me)
  - `prayer_request_comments` enviados → `where user_id = me`
  - `prayer_request_comments` recebidos → autor = me
  - `prayer_requests` publicados → `where author_id = me`
  - `prayer_logs` (já usado) → para ofensiva e dias ativos
- Para "recebidos", primeiro busca `id` dos pedidos do usuário e usa `.in("request_id", ids)`.
- Filtra cada série por `gte("created_at", startOf30dAgo)` para alimentar o gráfico; agrega contagens por dia (chave `YYYY-MM-DD` no fuso local).
- Retorna:

```ts
interface EngagementMetrics {
  kpis: {
    likes:    { received: Periods; sent: Periods };
    prayers:  { received: Periods; sent: Periods };
    comments: { received: Periods; sent: Periods };
    requestsPublished: Periods;
    activeDays30d: number;
    streak: number;
  };
  // últimos 30 dias, ordenado do mais antigo para o mais recente
  series: Array<{
    date: string; // YYYY-MM-DD
    label: string; // ex.: "12/05"
    likesReceived: number; likesSent: number;
    prayersReceived: number; prayersSent: number;
    commentsReceived: number; commentsSent: number;
    active: 0 | 1; // dia com prayer_log
  }>;
}
type Periods = { today: number; d7: number; d30: number; total: number };
```

- Agregação: cada série crua é uma lista de timestamps; um único loop calcula `today/d7/d30/total` e popula `series` por dia.

### 2. Componente — `src/components/EngagementPanel.tsx`

- Recebe `userId: string`. Faz a chamada e mantém estado local (`loading`, `data`, `range: "7d" | "30d"`).
- Layout (dentro de um `glass rounded-2xl p-6`):
  - **Cabeçalho**: título "Engajamento", subtítulo "Como sua presença tem impactado a Torre", e um `Tabs`/`ToggleGroup` com `7d` / `30d` (afeta o gráfico, não os KPIs).
  - **Linha de KPIs (grid 2 cols mobile / 4 cols desktop)** — cada KPI usa um mini-card com ícone, label, valor grande e badge "+N hoje":
    - Curtidas recebidas (`Heart` preenchido)
    - Curtidas enviadas (`Heart` outline)
    - Orações recebidas (`HandHeart`)
    - Orações enviadas (`HandHeart`)
    - Comentários recebidos/enviados (`MessageCircle`) — duas tiles
    - Pedidos publicados (`Megaphone`)
    - Ofensiva atual (`Flame`) com "X dias ativos em 30d"
  - Cada KPI também mostra os 4 períodos como rodapé pequeno: `Hoje · 7d · 30d · Total`.
  - **Gráfico** abaixo: `recharts` `AreaChart` ou `BarChart` empilhado com 2 séries selecionáveis (default: curtidas recebidas vs enviadas), período = `range`. Usa `ChartContainer` e tokens semânticos (`hsl(var(--primary))`, `hsl(var(--secondary))`).
  - **Heatmap simples** (opcional, leve) de 30 quadrados com `series[i].active` para visualizar dias ativos — pequena strip ao lado do KPI de ofensiva.
- Estados: skeleton enquanto `loading`; mensagem "Sem dados ainda" se tudo zerado.

### 3. Integração — `src/pages/Dashboard.tsx`

- Importar `EngagementPanel`.
- Inserir o card após o bloco existente de stats/streak (acima da seção de Eco/Notes, para dar destaque). Apenas renderiza quando `user` está disponível.
- Não duplicar dados: o `EngagementPanel` busca o próprio dataset; mantém os contadores do dashboard atuais como estão.

### 4. Performance e segurança

- Todas as queries são por `user_id`/`author_id` do usuário logado e respeitam as policies RLS já existentes (select público em likes/supporters/comments).
- Limite de leitura por série: últimos 30 dias (`gte` em `created_at`) para manter payload pequeno; campo `total` usa `count: "exact", head: true` em uma query separada (sem ler linhas).
- Chamada única ao montar; refetch ao trocar `range` é desnecessário (o range só re-renderiza a partir do mesmo `series` de 30d).

### Fora do escopo

- Sem comparações entre usuários / ranking.
- Sem exportação CSV.
- Sem realtime no painel (snapshot ao abrir; recarrega ao remontar).
- Não altera tabelas nem cria migrações.

### Detalhes técnicos

- Reaproveita `recharts` (já em `package.json`) e `ChartContainer` de `src/components/ui/chart.tsx` para tema consistente.
- `Periods.today/d7/d30` são derivados em JS dos timestamps já lidos para o gráfico; só `total` precisa de query `count head`.
- Datas formatadas no fuso local do navegador para alinhar com `fetchUserStreak`.
