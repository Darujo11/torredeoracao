## Objetivo
Fazer com que a rota `/` (início) mostre direto a Torre com os slots, para todos os usuários (logados ou não), em vez da landing page atual.

## Mudança

### `src/App.tsx`
Substituir o componente `HomeRoute` para sempre redirecionar para `/torre`:

```tsx
const HomeRoute = () => <Navigate to="/torre" replace />;
```

Remover o uso de `useAuth` dentro do `HomeRoute` (não é mais necessário) e o import de `Index` se não for mais usado em nenhum lugar — manter apenas como fallback se quisermos. Como a landing pública atual (`Index`) não será mais acessível por nenhuma rota, podemos:
- **Opção A (recomendada):** remover `Index` das rotas e do import.
- **Opção B:** manter `Index` acessível em outra rota como `/sobre`, caso queira preservar a landing.

Vou seguir a **Opção A**: a home é a Torre.

## Fora de escopo
- Não alterar `src/pages/Torre.tsx` (já tem o cabeçalho, a Torre 24h e a lista de slots).
- O Header continua com os links normais.
