## Simplificar cadastro: só WhatsApp + senha

O Supabase Auth exige e-mail, então geramos um pseudo-e-mail a partir do telefone (`<digitos>@torre.local`). O usuário só vê os campos **WhatsApp** e **Senha**. O número original é salvo em `profiles.phone` via trigger `handle_new_user` (já lê `raw_user_meta_data.phone`).

### Mudanças em `src/pages/Login.tsx`

- Remover campos: nome, e-mail, checkbox de termo.
- Remover botão "Continuar com Google" (não combina com fluxo só-telefone).
- Manter dois modos: Entrar / Cadastrar — ambos pedem apenas WhatsApp + senha.
- Validações:
  - WhatsApp: ao menos 10 dígitos (descartando máscara).
  - Senha: mínimo 6 caracteres.
- Em `signUp`, passar `options.data = { phone: digits, full_name: digits }` para alimentar o trigger.
- Após `signUp` bem-sucedido, tentar `signInWithPassword` automaticamente; se logar, redireciona para `/dashboard`. Caso contrário (confirmação de e-mail ativa no Supabase), volta ao modo login.

### Pré-requisito no Supabase (você precisa fazer 1x)

Em **Authentication → Providers → Email** desligar **"Confirm email"**. Como o "e-mail" é fictício, nenhuma confirmação chegaria — sem isso o signup é criado mas o login falha com "Email not confirmed".

### Observação

Esse modelo funciona bem para uma comunidade fechada. Se mais tarde quiser SMS de verdade (OTP via WhatsApp/SMS), trocamos por `signInWithOtp({ phone })` e configuramos um provedor SMS no Supabase.