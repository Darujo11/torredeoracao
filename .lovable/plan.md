## Bump de versão para forçar atualização

Não há service worker no projeto — a versão é apenas exibida (Footer + Perfil) via `APP_VERSION` em `src/lib/app-version.ts`.

### Mudança
- `src/lib/app-version.ts`: `1.1.0` → `1.1.1` (patch bump).

### Observação
Sem service worker registrado, o navegador já busca os assets novos no próximo carregamento (Vite gera hashes nos arquivos a cada build). O bump serve para o usuário identificar visualmente a nova versão no rodapé/perfil. Se quiser invalidação ativa de cache (ex.: forçar reload em abas abertas), precisaria adicionar um SW — me avise.
