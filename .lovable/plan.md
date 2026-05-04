# Botão "Marcar como Orado" muda quando já marcou no dia

## O que será feito (apenas `src/pages/Dashboard.tsx`)

1. Carregar, junto com as outras estatísticas, se já existe registro em `prayer_logs` do usuário hoje (a partir das 00h locais).
2. Guardar em estado `prayedToday`.
3. Quando `prayedToday === true`:
   - Botão fica desabilitado
   - Visual muda para estilo "confirmado" (fundo suave da cor secundária + borda + cor da fonte secundária, sem o gradiente dourado)
   - Ícone vira um check
   - Texto vira "Orado hoje"
4. Após clicar e gravar com sucesso, o `loadAll()` já é chamado e o botão troca imediatamente para o estado "Orado hoje".

Sem mudanças de schema, sem mudanças em outros arquivos.