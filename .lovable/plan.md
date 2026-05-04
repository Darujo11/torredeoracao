## Por que o cadastro está falhando

Dois problemas aparecem nos logs de rede:

1. `email_provider_disabled` → o provedor **Email** está desligado no Supabase Auth, então qualquer `signUp` retorna erro.
2. `email_address_invalid` → o Supabase rejeita o domínio `@torre.local` (TLDs `.local` não são aceitos pelo validador).

## Correções

### 1. Habilitar Email Provider (no Supabase, automático via tool)
Em modo de build vou usar `configure_auth` para:
- Habilitar `email_enabled = true`
- Garantir `email_confirm = false` (sem confirmação por e-mail, já que o "e-mail" é fictício)

### 2. Trocar o domínio do pseudo-e-mail em `src/pages/Login.tsx`
- `@torre.local` → `@torredeoracao.app` (TLD válido, aceito pelo validador do Supabase)
- Atualizar a função `phoneToEmail()`:

```ts
const phoneToEmail = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `${digits}@torredeoracao.app`;
};
```

### 3. Migração de usuários já criados (se houver)
Como nenhum cadastro foi concluído com sucesso (todos os signups deram 400), não há usuários para migrar. Quem testou antes pode simplesmente cadastrar de novo.

## Resultado esperado
Após essas mudanças, o fluxo será:
1. Usuário digita WhatsApp + senha
2. App faz `signUp` com `<digitos>@torredeoracao.app`
3. Trigger `handle_new_user` cria `profile` com `phone` e role `intercessor`
4. App faz `signInWithPassword` automaticamente e redireciona para `/dashboard`
