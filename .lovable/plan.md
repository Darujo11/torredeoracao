# Ajustes no menu do header

Duas mudanças simples no `src/components/Header.tsx`:

1. **Remover "Início"** — o link `/` leva para a mesma tela que **Torre 24h** (`/` redireciona pra `/torre`), então tirá-lo evita duplicidade. O logo no canto esquerdo continua levando para `/`, então quem quiser "voltar ao começo" ainda consegue.
2. **Mover "Meu Painel" para o final** do menu, antes do botão Admin (quando aparece).

## Nova ordem do menu

`Torre 24h · Pedidos · Comunidade · Meu Painel · (Admin)`

## Fora de escopo

- Mexer em outras rotas ou no logo.
