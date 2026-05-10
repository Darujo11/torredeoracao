## Objetivo

Adicionar no **menu do avatar** (Header dropdown) o item **"Atualizar app"**, logo abaixo de "Meu perfil". O comportamento é o mesmo do botão já existente em `/perfil`: limpa service workers + Cache Storage e recarrega a página com cache-buster.

## Mudanças

### 1) Novo `src/components/RefreshAppMenuItem.tsx`
Encapsula a lógica em um componente reutilizável:
- Estado interno `refreshing`.
- Função `forceAppRefresh()` (idêntica à atual em `Perfil.tsx`).
- Renderiza um `<DropdownMenuItem>` com ícone `RefreshCw` e texto "Atualizar app" (anima rotação durante o refresh).
- `onSelect` previne fechamento do menu até a recarga concluir.

### 2) `src/components/Header.tsx`
Inserir `<RefreshAppMenuItem />` entre **"Meu perfil"** e **"Baixar app"**:
```tsx
<DropdownMenuItem onClick={() => navigate("/perfil")}>Meu perfil</DropdownMenuItem>
<RefreshAppMenuItem />
<InstallAppMenuItem />
<DropdownMenuItem onClick={signOut}>Sair</DropdownMenuItem>
```

### 3) `src/pages/Perfil.tsx`
Substituir o card "App" pelo mesmo componente reutilizável **OU** mantê-lo como está. Para evitar duplicação de lógica, vou refatorar `Perfil.tsx` para usar `forceAppRefresh` exportado de um util compartilhado (`src/lib/refresh-app.ts`), assim tanto o card quanto o menu chamam a mesma função. O card continua visível em `/perfil`.

## Resultado esperado

Ao abrir o menu do avatar, o usuário vê:
- Meu perfil
- **Atualizar app** ← novo
- Baixar app (se aplicável)
- Sair

Clicando em "Atualizar app", o app limpa caches e recarrega na versão mais recente, em qualquer rota.
