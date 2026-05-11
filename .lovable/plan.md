Vou corrigir a lógica do menu de perfil para que a opção de instalar o app apareça logo abaixo de “Meu perfil” sempre que o app ainda não estiver instalado.

**O que vou fazer**
1. Ajustar `InstallAppMenuItem` para não depender de `canInstall` para ser exibido.
2. Manter o item visível em navegadores sem prompt nativo e, ao clicar, abrir as instruções corretas em vez de esconder a opção.
3. Validar o fluxo no menu do avatar para garantir a ordem: `Meu perfil` → `Baixar app` → demais ações.

**Resultado esperado**
- O usuário verá `Baixar app` abaixo de `Meu perfil`.
- Se o navegador suportar instalação direta, o clique abrirá o prompt.
- Se não suportar, o clique abrirá as instruções de instalação.
- Se o app já estiver instalado, a opção continuará oculta.

**Detalhes técnicos**
- Arquivo principal: `src/components/InstallAppMenuItem.tsx`
- Possível ajuste complementar: usar a mesma lógica já aplicada em `Perfil.tsx` e no banner para manter comportamento consistente.
- Não vou mexer em backend nem em outras funcionalidades fora desse fluxo.