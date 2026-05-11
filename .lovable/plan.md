## Bump manual de versão

### O que será feito

1. **Criar `src/lib/app-version.ts`** com a constante `APP_VERSION = "1.0.0"` (ponto único de atualização — basta editar esse arquivo nos próximos bumps).

2. **Mostrar a versão no Perfil** — adicionar uma linha discreta tipo `Versão 1.0.0` logo abaixo do botão "Atualizar versão do app", no card "App".

3. **Mostrar a versão no rodapé** (`src/components/Footer.tsx`) — texto pequeno e sutil ao lado do copyright (ex: `· v1.0.0`).

### Como atualizar nos próximos releases

Basta editar `APP_VERSION` em `src/lib/app-version.ts` e publicar. A versão aparece automaticamente em Perfil e rodapé.

### Observações

- Não muda comportamento, só exibe o número.
- Versão inicial sugerida: `1.0.0`. Me avise se quiser começar em outro número (ex: `0.9.0`, `2026.05.11`).
