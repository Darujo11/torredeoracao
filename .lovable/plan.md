## Objetivo

Adicionar no `/perfil` um **botão "Atualizar versão do app"** que força o navegador a buscar a versão mais nova do app, descartando caches antigos. Útil para usuários que ficaram com uma build antiga aberta no celular e não enxergam recursos novos (ex.: aviso, mobilização).

## Como vai funcionar

Ao clicar:
1. Tenta desregistrar **service workers** existentes (`navigator.serviceWorker.getRegistrations` → `unregister()`).
2. Limpa todas as **Cache Storage** (`caches.keys()` → `caches.delete(...)`).
3. Mostra um toast "Atualizando…".
4. Faz `window.location.reload()` com query string `?v=<timestamp>` para furar cache HTTP.

Tudo isso é client-side; nenhuma mudança no banco.

## Arquivos

### `src/pages/Perfil.tsx`
Adicionar um novo card no final da página (depois do card "Trocar senha"):

```
┌─────────────────────────────────────────┐
│ APP                                     │
│ Versão atual: 2026-05-10  [opcional]    │
│                                         │
│ Se algo não estiver aparecendo certo,   │
│ atualize a versão do app.               │
│                                         │
│ [ ⟳ Atualizar versão do app ]           │
└─────────────────────────────────────────┘
```

- Ícone `RefreshCw` da `lucide-react`.
- Botão `variant="outline"` com estado `loading` durante a limpeza.
- Função `forceAppRefresh()` definida no próprio arquivo.

## Resultado esperado

Usuário entra no `/perfil`, rola até o final, vê o card "App" e clica no botão. O app limpa caches/SW e recarrega na versão mais recente.
