# Corrigir Pedidos de Oração

## Causa provável
A query atual usa joins embutidos do PostgREST (`profiles(full_name)` e `request_supporters(count)`), que só funcionam se houver foreign keys reconhecidas. Se faltar uma FK, a query inteira falha e a lista nunca aparece. Erros também não estão sendo logados, o que esconde o problema.

## O que será feito

### 1. `src/lib/prayer-data.ts` — `fetchPrayerRequests`
Substituir o join único por 3 chamadas independentes e robustas:
1. Buscar `prayer_requests` (sem joins)
2. Buscar `profiles` dos `author_id` em uma chamada `in()`
3. Buscar `request_supporters` por `request_id` `in()` e contar no client
- Mapeia tudo para o tipo `PrayerRequest`
- Mantém a regra de anônimo

### 2. `src/lib/prayer-data.ts` — `createPrayerRequest` / `supportRequest`
- Trim em título/descrição
- Tratamento de duplicate em apoio mantido

### 3. `src/pages/Pedidos.tsx`
- Validar título e descrição antes de enviar
- Logar erros no console para diagnóstico
- Mostrar mensagens de toast mais claras quando der erro
- Resetar `loading` corretamente em recargas

## Pré-requisitos no backend (RLS)
Para funcionar é preciso ter, na tabela `prayer_requests`:
- SELECT permitido para `authenticated` (ou anon, dependendo do escopo)
- INSERT permitindo `auth.uid() = author_id` ou `is_anonymous = true`

E em `request_supporters`:
- SELECT permitido para autenticados
- INSERT com `auth.uid() = user_id`
- Constraint UNIQUE (request_id, user_id) para evitar apoio duplicado

Se algum erro de RLS aparecer no console depois do ajuste, eu identifico exatamente qual policy falta.

## Resultado
A lista de pedidos passa a carregar; criar e apoiar pedidos voltam a funcionar com mensagens de erro claras se algo no banco estiver bloqueando.