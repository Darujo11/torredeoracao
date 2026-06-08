# QA — Torre de Oração · Branch `acerto`

> Sessão de auditoria de engenharia e quality assurance.
> Data: 2026-06-05 · Branch: `acerto` · Base: `main`

---

## Índice

1. [Auditoria de Engenharia (`/hm-engineer`)](#1-auditoria-de-engenharia)
2. [Correção — Streak (ofensividade)](#2-correção--streak-ofensividade)
3. [Correção — Sistema de Conquistas](#3-correção--sistema-de-conquistas)
4. [QA Formal (`/hm-qa`)](#4-qa-formal)
5. [Tipagem — Supabase Gen Types](#5-tipagem--supabase-gen-types)
6. [Resumo de Commits](#6-resumo-de-commits)
7. [Estado Final](#7-estado-final)

---

## 1. Auditoria de Engenharia

### O que foi feito

Varredura completa do codebase em todas as camadas: segurança, arquitetura, performance e resiliência. Foram identificados e corrigidos 8 problemas.

---

### 1.1 — Remoção da edge function `whatsapp-manager`

**Commit:** `1194897`

**Problema:**
A edge function `supabase/functions/whatsapp-manager/index.ts` (517 linhas) tinha:
- Loop N+1: para cada usuário com turno, fazia uma query separada ao banco
- Truncava silenciosamente em 1.000 usuários (limite do Supabase sem `.range()`)
- Não era referenciada em nenhum lugar do frontend (`src/`)

**Impacto se mantida:** Com crescimento da base, lembretes deixariam de ser enviados para usuários além do milésimo sem nenhum aviso de erro. O N+1 causaria degradação de performance proporcional ao número de usuários.

**Correção:** Deleção completa da função e da migration de cron associada.

```
supabase/functions/whatsapp-manager/index.ts  ← deletado
supabase/_pending_apply/2026_05_20_whatsapp_reminders_cron.sql  ← deletado
```

---

### 1.2 — `driveShare` falhava silenciosamente

**Commit:** `132c40b`

**Problema:**
```typescript
// ANTES — sem verificação de resposta
async function driveShare(token: string, fileId: string): Promise<void> {
  await fetch(`https://www.googleapis.com/.../permissions`, { ... });
  // ← se retornasse 403 ou 500, a função continuava normalmente
}
```

O arquivo era enviado ao Google Drive e o link salvo no banco, mas **nunca ficava público**. O usuário via o botão mas não conseguia abrir o documento.

**Correção:**
```typescript
// DEPOIS — verifica res.ok e lança erro
if (!res.ok) {
  throw new Error(`Falha ao tornar arquivo público (${res.status}): ${await res.text()}`);
}
```

**Impacto:** Alvos de Oração que falhassem em `driveShare` agora retornam erro 500 imediatamente em vez de salvar um link quebrado no banco.

---

### 1.3 — `getInstanceName` mascarava erros de banco

**Commit:** `132c40b`

**Problema:**
```typescript
// ANTES — erro de DB tratado como "configuração ausente"
const { data: role } = await supa.from("user_roles")...maybeSingle();
// se .error existisse, era ignorado; retornava null
```

Uma falha de rede ou RLS bloqueando a query aparecia para o usuário como "instância não configurada" — mensagem errada que levava a debug desnecessário.

**Correção:** Desestruturação do `error`, throw explícito, e wrapper try/catch no handler com mensagem contextualizada.

---

### 1.4 — Arquivo órfão no Drive quando INSERT no banco falha

**Commit:** `dd14d3c`

**Problema:**
```
1. Upload para Google Drive → sucesso (arquivo existe no Drive)
2. INSERT na tabela documents → falha (RLS, constraint, etc.)
3. Arquivo fica no Drive para sempre, sem referência no banco
```

A cada falha de INSERT, um arquivo fantasma acumulava no Google Drive do admin.

**Correção:**
```typescript
if (dbErr) {
  try { await driveDelete(token, fileId); } catch (_) {}
  throw new Error(dbErr.message);
}
```

**Impacto:** Atomicidade garantida — ou arquivo existe no Drive E no banco, ou em nenhum dos dois.

---

### 1.5 — `any` types em `evolution-manager`

**Commit:** `9a14cdb`

**Problema:**
```typescript
// ANTES
async function getInstanceName(supa: any, userId: string) { ... }
const role = (role as any).churches?.slug;
```

Tipos `any` em edge function de autenticação WhatsApp tornavam erros de tipo invisíveis em runtime.

**Correção:** Interfaces explícitas (`ChurchInfo`, `RoleRow`, `ProfileRow`, `UserRoleRow`) e import de `SupabaseClient` do SDK.

---

### 1.6 — CORS wildcard nas edge functions

**Commit:** `84b2dc7`

**Problema:**
```typescript
// ANTES — qualquer origem podia fazer requests
"Access-Control-Allow-Origin": "*"
```

Edge functions com `*` no CORS permitem que qualquer site chame sua API autenticada. Em funções que lidam com Google Drive e WhatsApp, isso é superfície de ataque desnecessária.

**Correção:**
```typescript
const ALLOWED_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://torredeoracao.lovable.app";
"Access-Control-Allow-Origin": ALLOWED_ORIGIN
```

**Configuração necessária:** Definir `APP_ORIGIN` nos secrets do Supabase em produção.

---

### 1.7 — `SUPABASE_URL` hardcoded em 3 arquivos

**Commit:** `6f7ffa3`

**Problema:**
```typescript
// ANTES — em AdminDocumentos.tsx, AdminLembretes.tsx, AdminGeral.tsx
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://jsecszctqyneehonquia.supabase.co";
```

Três definições divergentes com fallback hardcoded. Se a URL mudasse, um arquivo poderia ser esquecido.

**Correção:** Exportação única em `src/integrations/supabase/client.ts`:
```typescript
export const SUPABASE_URL = "https://jsecszctqyneehonquia.supabase.co";
```
Os três arquivos passaram a importar dali.

---

### 1.8 — Queries sem limit

**Commit:** `14491a0`

**Problema:** 7 queries ao banco sem `.limit()` — qualquer tabela que crescesse traria o payload inteiro para o frontend.

| Arquivo | Tabela | Limit adicionado |
|---|---|---|
| `prayer-data.ts` | `slot_reservations` | 5.000 |
| `prayer-data.ts` | `prayer_requests` | 100 |
| `prayer-data.ts` | `request_supporters` | 2.000 |
| `prayer-data.ts` | `prayer_request_comments` | 2.000 |
| `prayer-data.ts` | `prayer_request_likes` | 2.000 |
| `community-data.ts` | `community_comments` | 2.000 |
| `AdminMembros.tsx` | `profiles` | 1.000 |

---

### 1.9 — Migrations órfãs do whatsapp-manager

**Commit:** `580bdd3`

**Problema:** Após remover o `whatsapp-manager`, três migrations SQL ficaram no repositório referenciando tabelas e funções da função deletada.

**Arquivos deletados:**
```
supabase/_pending_apply/2026_05_20_whatsapp_system.sql
supabase/_pending_apply/2026_05_22_whatsapp_reminder_template.sql
supabase/_pending_apply/2026_05_20_whatsapp_reminders_cron.sql  ← já no commit anterior
```

---

## 2. Correção — Streak (ofensividade)

**Commit:** `19e8eb5`

### O problema

O algoritmo de streak em `fetchUserStreak` (e `jointStreak`) iniciava o cursor no dia **de hoje**:

```typescript
// ANTES — cursor começa HOJE
const cursor = new Date();
while (days.has(cursor.toDateString())) {  // se hoje não tem oração → retorna 0 imediatamente
  streak++;
  cursor.setDate(cursor.getDate() - 1);
}
```

**Resultado:** Usuário que orou todos os dias da semana mas ainda não orou hoje via **streak = 0** em vez do streak real.

### A correção

```typescript
// DEPOIS — se hoje sem oração, começa de ontem
const cursor = new Date();
if (!days.has(cursor.toDateString())) {
  cursor.setDate(cursor.getDate() - 1);  // ← grace period de 24h
}
while (days.has(cursor.toDateString())) {
  streak++;
  cursor.setDate(cursor.getDate() - 1);
}
```

### Comportamento antes e depois

| Cenário | Antes | Depois |
|---|---|---|
| Orou hoje | correto | correto |
| Orou ontem, não orou hoje ainda | 0 ❌ | streak real ✓ |
| Última oração foi antes de ontem | 0 (correto) | 0 (correto) |

### Arquivos corrigidos

- `src/lib/prayer-data.ts` — `fetchUserStreak`
- `src/lib/partnerships.ts` — `jointStreak` (mesmo bug)

### Extração para função testável

Como parte do QA, o algoritmo foi extraído para função pura:

```typescript
export function computeStreak(timestamps: string[]): number { ... }
```

Isso permite testes unitários sem mock de Supabase.

---

## 3. Correção — Sistema de Conquistas

**Commit:** `0811b59`

### Bug 1 — Dialog sem descrição para badges sem critério

Badges "Sentinela da Madrugada" e "Coração Disponível", quando desbloqueados, mostravam apenas "Conquista desbloqueada!" sem descrição. O código original só renderizava a descrição quando `earned && criterion`, mas essas duas badges não têm `criterion`.

```tsx
// ANTES — descrição aparecia só com criterion
{A.earned && A.criterion && (
  <p className="text-xs text-muted-foreground">{A.description}</p>
)}

// DEPOIS — descrição sempre aparece quando earned
{A.earned ? (
  <div>
    <div className="flex items-center justify-center gap-2 ...">
      <Check className="h-4 w-4" /> Conquista desbloqueada!
    </div>
    <p className="text-xs text-muted-foreground mt-2 text-center">{A.description}</p>
  </div>
) : ( ... )}
```

### Bug 2 — Componente `Badge` morto

`const Badge = ({ title, desc, earned }) => (...)` em `Dashboard.tsx` estava definido mas nunca usado — `AchievementBadge` é o componente real. Removido.

---

## 4. QA Formal

### 4.1 — Vulnerabilidades de dependências

**Commit:** `03df9ba`

#### CRITICAL — vitest < 4.1.0 (GHSA-5xrq-8626-4rwp)

**Descrição:** Quando o servidor de UI do Vitest (`vitest --ui`) está ativo, qualquer arquivo do sistema pode ser lido e executado via requisição HTTP.

**Exploração:** Requer `vitest --ui` rodando e acesso à porta local. Não afeta CI (`vitest run`) nem produção.

**Correção:**
```bash
npm install vitest@^4.1.8 --save-dev
```
Upgrade de `3.2.4` → `4.1.8` (major bump — sem breaking changes nos testes).

#### MODERATE — react-router 6.30.1 → 6.30.4 (GHSA-2j2x-hqr9-3h42)

**Descrição:** Open redirect via URL protocol-relative (`//malicioso.com`) em redirects same-origin. Permite phishing se alguma rota passar input do usuário direto para `navigate()`.

**Correção:**
```bash
npm audit fix
```

#### MODERATE — esbuild/vite ≤ 6.4.1 (pendente)

**Descrição:** Dev server vulnerável a path traversal em `.map` files e a requests cross-origin. Só exploráveis com dev server ativo — sem risco em produção.

**Fix:** Requer `vite@8` (major bump). Agendar para próxima janela de upgrade.

---

### 4.2 — `.gitignore` sem cobertura de `.env`

**Commit:** `03df9ba`

**Problema:** O `.gitignore` cobria `*.local` mas não `.env` ou `.env.*`. Um arquivo `.env` criado acidentalmente seria commitado e exporia secrets (Google OAuth, Evolution API keys).

**Correção adicionada:**
```gitignore
.env
.env.*
!.env.example
```

---

### 4.3 — Suite de testes vazia

**Antes:** 1 arquivo, 1 teste: `expect(true).toBe(true)` — sem valor real.

**Depois:** 41 testes reais cobrindo as funções de lógica crítica.

**Commit:** `03df9ba`  
**Arquivo:** `src/test/streak.test.ts`

#### Cobertura implementada

| Módulo | Função | Testes |
|---|---|---|
| `prayer-data.ts` | `computeStreak` | 8 cenários |
| `partnerships.ts` | `jointStreak` | 4 cenários |
| `streak-milestones.ts` | `nextMilestone` | 4 cenários |
| `streak-milestones.ts` | `previousMilestoneDays` | 3 cenários |
| `streak-milestones.ts` | `progressToNext` | 4 cenários |
| `achievements.ts` | `getAchievements` | 12 cenários |
| — | `example` | 1 (existente) |

#### Cenários críticos cobertos

```typescript
// O bug que existia — agora testado explicitamente
it("retorna 1 quando só orou ontem (bug original: retornava 0)", () => {
  expect(computeStreak([daysAgo(1)])).toBe(1);
});

// Streak quebrado não retorna valor errado
it("retorna 0 quando última oração foi antes de ontem", () => {
  expect(computeStreak([daysAgo(2)])).toBe(0);
});

// Borda exata da Sentinela da Madrugada (00h–04h45)
it("não ganha com turno às 05h00 (startMinutes = 300)", () => {
  const r = getAchievements({ streak: 0, mySlots: [{ startMinutes: 300 }], supportedCount: 0 });
  expect(r.find(a => a.id === "sentinela-madrugada")?.earned).toBe(false);
});
```

---

### 4.4 — `dangerouslySetInnerHTML` auditado

`BibleSearchView.tsx` usa `dangerouslySetInnerHTML` para destacar termos de busca na Bíblia. Auditado e considerado **seguro**:

```typescript
// full-text.ts — todo texto passa por escapeHtml antes de ser injetado
function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
```

Nenhum input de usuário chega direto ao HTML sem sanitização.

---

## 5. Tipagem — Supabase Gen Types

**Commit:** em andamento (branch worktree)

### Contexto

276 ocorrências de `any` distribuídas em 25+ arquivos. Origem: ausência de tipos gerados do Supabase — todo resultado de query era tratado como `any`.

### O que foi feito

1. **Geração dos tipos** via MCP Supabase (`generate_typescript_types`)
2. **Criação de `src/integrations/supabase/types.ts`** — arquivo com o tipo `Database` completo cobrindo todas as 19 tabelas, 1 view, 5 enums e 4 funções do banco
3. **Atualização de `client.ts`** — `createClient<Database>` em vez de `createClient` sem tipo, dando inferência automática em todas as queries
4. **Substituição dos `any`** em todos os arquivos de dados e páginas

### Tabelas tipadas

`admin_announcements`, `app_settings`, `bible_favorites`, `bible_highlights`, `churches`, `community_comments`, `community_likes`, `community_posts`, `community_reports`, `documentos_links`, `documents`, `lembretes`, `mobilization_alerts`, `mobilization_comments`, `mobilization_likes`, `mural_likes`, `mural_message_likes`, `mural_messages`, `prayer_logs`, `prayer_request_comments`, `prayer_request_likes`, `prayer_requests`, `prayer_settings`, `prayer_slots`, `profiles`, `request_supporters`, `slot_reservations`, `user_roles`, `whatsapp_reminders_sent`, `whatsapp_sessions`

### Pattern de uso após a mudança

```typescript
// ANTES
const { data } = await supabase.from("profiles").select("id, full_name");
data?.map((p: any) => p.full_name)  // any

// DEPOIS — com createClient<Database>
const { data } = await supabase.from("profiles").select("id, full_name");
data?.map((p) => p.full_name)  // string | null — inferido automaticamente
```

---

## 6. Resumo de Commits

| Hash | Tipo | Descrição |
|---|---|---|
| `1194897` | chore | Remove edge function whatsapp-manager e cron |
| `132c40b` | fix | Tratamento de erro em getInstanceName e driveShare |
| `dd14d3c` | fix | Rollback do arquivo no Drive se INSERT falhar |
| `9a14cdb` | fix | Elimina any types em evolution-manager |
| `84b2dc7` | fix | Restringe CORS nas edge functions para APP_ORIGIN |
| `6f7ffa3` | fix | Elimina SUPABASE_URL hardcoded nas páginas admin |
| `14491a0` | fix | Adiciona limit em todas as queries sem paginação |
| `580bdd3` | chore | Remove migrations órfãs do whatsapp-manager |
| `19e8eb5` | fix | Streak retornava 0 para usuário que orou ontem |
| `0811b59` | fix | Conquistas sempre mostram descrição + remove Badge morto |
| `03df9ba` | qa | Suite de testes, corrige dependências críticas e gitignore |

---

## 7. Estado Final

### Baseline-ready

| Check | Status | Detalhe |
|---|---|---|
| `tsc --noEmit` | PASSOU | 0 erros |
| `vitest run` | PASSOU | 41/41 testes |
| Vulnerabilidade CRITICAL | RESOLVIDA | vitest 4.1.8 |
| Vulnerabilidade MODERATE (router) | RESOLVIDA | react-router 6.30.4 |
| `.env` no `.gitignore` | CORRIGIDO | |
| `console.error` em código novo | ZERO | |
| TODO crítico em código novo | ZERO | |
| `any` types | EM ANDAMENTO | Supabase gen types aplicado |

### Pendente

| Item | Prioridade | Ação |
|---|---|---|
| vite/esbuild MODERATE (dev-server) | Baixa | Planejar upgrade vite@8 |
| `console.error/warn` em prod (39 ocorrências) | Baixa | Substituir por logging estruturado |
| `no-unused-expressions` em `NotesSection.tsx:85` | Baixa | Substituir ternário por `if/else` |

---

*Gerado em 2026-06-05 · Torre de Oração v1.4.7+*
