## Problema

No cadastro (`src/pages/Login.tsx`), enviamos `data: { phone: digits, full_name: digits }` para o Supabase. O trigger `handle_new_user` salva esse `full_name` em `profiles.full_name` — por isso o "nome" que aparece no Perfil e no Header é, na verdade, o número do WhatsApp.

## Plano

### 1. `src/pages/Login.tsx` — pedir o nome no cadastro

- Adicionar campo "Nome completo" (`name`) ao `form`, exibido somente quando `mode === "signup"`.
- Validar: mínimo 2 caracteres, máximo 120, trim.
- No `signUp`, enviar `data: { phone: digits, full_name: form.name.trim() }` (sem mais usar o telefone como nome).
- Manter o restante do fluxo igual (pseudo-email a partir do telefone, login automático após signup).

### 2. `src/pages/Perfil.tsx` — corrigir contas já criadas

- Detectar quando `full_name` está ausente OU é igual a `phone` (somente dígitos) e, nesse caso, deixar o input vazio com placeholder "Como devemos te chamar?" para incentivar o preenchimento.
- Sem mudança de schema; o usuário simplesmente edita e salva.

### 3. `src/components/Header.tsx` — fallback mais amigável

- Se `full_name` estiver vazio ou for igual ao telefone (apenas dígitos), exibir "Intercessor" no menu em vez do número. Iniciais caem para "IN".

### Fora de escopo

- Migração SQL em massa para limpar `full_name = phone` no banco (usuários existentes corrigem ao editar o perfil).
- Trigger `handle_new_user` continua igual; ele já respeita o `full_name` enviado nos metadados.

### Detalhes técnicos

Helper compartilhado simples (inline em cada arquivo, sem novo módulo):
```ts
const looksLikePhone = (s?: string | null) => !!s && /^\d{10,}$/.test(s.replace(/\D/g, "")) && s.replace(/\D/g, "") === s.replace(/\s/g, "");
```
Usado em Perfil e Header para decidir o fallback.
