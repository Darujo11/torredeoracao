## Objetivo

Tornar o "Estou orando" mais sagrado e viciante de forma saudável:

1. **Botão muda para "🙏 Orei por você"** com contador claro.
2. **Estado pós-clique**: o botão fica em verde bandeira mostrando "🙏 Você orou (N)".
3. **Notificação para o autor**: ao abrir o Dashboard, ele vê um cartão "**N irmãos(ãs) oraram pelo seu pedido hoje**" com o(s) último(s) nome(s).

## Mudanças

### 1. `src/pages/Pedidos.tsx` — botão

- Texto:
  - antes do clique: `🙏 Orei por você · {count}`
  - depois do clique (próprio user já apoiou): `🙏 Você orou · {count}` (variant primary com `bg-flag-green/15 text-flag-green border-flag-green/40`, `disabled` + `cursor-default`).
- Adicionar estado local `mySupports: Set<string>` carregado a partir de `request_supporters` filtrando por `user_id` (uma query no `load()`).
- Pequena animação `animate-scale-in` por ~1s ao acabar de orar (flag igual ao `justMarked` do Dashboard).
- Manter o realtime existente (já recarrega ao chegarem novos `request_supporters`).
- Substituir título "Orando agora" por "Quem já orou" para refletir bem o tempo (não está orando ao vivo, já orou).

### 2. `src/lib/prayer-data.ts` — nova função `fetchPrayerEcho`

```ts
export interface PrayerEcho {
  totalToday: number;        // somatório de novos supporters hoje em todos os pedidos do user
  byRequest: Array<{
    requestId: string;
    title: string;
    newToday: number;
    sampleNames: string[];   // até 3 nomes mais recentes
  }>;
}

export async function fetchPrayerEcho(userId: string): Promise<PrayerEcho>;
```

Lógica:
1. Buscar `prayer_requests.id, title` onde `author_id = userId` (ignora pedidos anônimos? — ver "Detalhes").
2. Buscar `request_supporters` desses ids com `created_at >= startOfDay` (fuso local — mas comparação no servidor: usar ISO da meia-noite local convertido a UTC).
3. Excluir o próprio user dos contadores.
4. Resolver nomes via `profiles`.
5. Retornar agregado.

### 3. `src/components/PrayerEchoCard.tsx` — novo componente

Cartão exibido no topo do Dashboard (acima do banner do bastão) **somente quando** `totalToday > 0`:

> 🙏 **12 irmãos(ãs) oraram pelos seus pedidos hoje.**
> "Cura da minha mãe" · +5 (Maria, João, +3)
> "Provisão" · +7 (Lucas, +6)

- Ícone `HandHeart` ou `Heart`, em `text-flag-green`.
- Botão "Ver pedidos" → link para `/pedidos`.
- Botão "×" para dispensar na sessão.
- Visual: glass + `bg-flag-green/10 border-flag-green/30 animate-fade-in`.

### 4. `src/pages/Dashboard.tsx` — integrar

- Novo state `echo: PrayerEcho | null`, carregado em `loadAll()` via `fetchPrayerEcho(user.id)`.
- Renderizar `<PrayerEchoCard data={echo} />` antes de `<BatonBanner />`.

### 5. (Opcional) "Última vez que vi" via localStorage

Para evitar mostrar o eco quando nada mudou desde a última visita:
- Guardar `localStorage.echo_seen_at_<userId> = now` ao montar o Dashboard **se** o cartão foi exibido.
- Filtrar `byRequest` para mostrar apenas supporters com `created_at > lastSeen` (ou `startOfDay`, o que for mais recente).
- Pra MVP, vamos com **"hoje"** simples (mais previsível: zera à meia-noite). O `lastSeen` fica como melhoria futura.

## Detalhes técnicos / decisões

- **Pedidos anônimos do próprio user**: o autor ainda recebe o eco, porque `author_id` é preenchido só quando `is_anonymous=false`. Para não perder, posso opcionalmente armazenar `author_id` mesmo em anônimos (apenas para o autor ver o eco) — mas isso muda dado existente e RLS, fora deste escopo. **MVP: só pedidos não-anônimos geram eco.**
- **Filtro de "hoje"**: meia-noite local do navegador → ISO → comparar `created_at` no Supabase com `gte`.
- **Privacidade**: `sampleNames` usa o mesmo cuidado já existente em `fetchPrayerRequests` (telefone como nome → "Intercessor(a)").

## Fora do escopo

- Push notifications nativas / e-mail.
- Permitir desfazer "Orei por você" (a tabela permite delete; podemos adicionar depois).
- "Eco" para pedidos anônimos.
- Histórico semanal/mensal de quem orou.
