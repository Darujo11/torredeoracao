## Objetivo

Tornar o **alerta de mobilização** (botão "Enviar aviso" do admin) **persistente por 24 horas**, exibido como card inline na página `/torre`, **logo abaixo do mural de avisos do admin** e acima do "Orando agora".

Hoje a mobilização é só um toast efêmero — quem não estava conectado no momento perde. Vamos manter o toast em tempo real e adicionar um card persistente que mostra o último alerta enviado nas últimas 24 h.

## Mudanças

### 1) Novo componente `src/components/MobilizationAlertCard.tsx`
- Faz `select` em `mobilization_alerts` ordenando por `created_at desc`, pegando o mais recente.
- Mostra apenas se `created_at >= now - 24h`.
- Realtime: assina inserts em `mobilization_alerts` para atualizar sozinho.
- Conteúdo do card:
  - Ícone `Megaphone` + rótulo "MOBILIZAÇÃO" em maiúsculas (cor `secondary`).
  - Mensagem do admin.
  - Lista compacta dos turnos vagos (até 4 + "+N"), reaproveitando `formatSlotTime`.
  - Botão "Ver grade" que rola até `#grade-slots`.
  - Botão "X" para fechar; persistência em `localStorage` por id (`mobilization-alert:dismissed`).
- Visual coerente com o `AdminAnnouncementBanner`: rounded-2xl, gradiente sutil do `secondary`, borda `secondary/40`.

### 2) `src/pages/Torre.tsx`
- Importar `MobilizationAlertCard`.
- Renderizar **abaixo** de `<AdminAnnouncementBanner />` e **acima** de `<PrayingNowMural />`:
```tsx
<AdminAnnouncementBanner className="mb-4" />
<MobilizationAlertCard className="mb-4" />
<PrayingNowMural className="mb-4" />
```

### 3) Toast em tempo real — manter como está
O `MobilizationListener` continua disparando o toast para usuários online. O card persistente é o complemento para quem entra depois.

## Observações

- A tabela `mobilization_alerts` já existe (após o SQL enviado anteriormente). A policy de SELECT atual permite que qualquer **autenticado** leia. Se quiser que o card apareça também para visitantes deslogados, precisamos relaxar a policy para `anon` — confirmo se é o caso.
- Por padrão, vou manter o card visível **apenas para autenticados** (mesma audiência que vê o toast hoje).

## Resultado esperado

Quando o admin envia uma mobilização, ela aparece imediatamente como toast para quem está online E fica disponível por 24 h como card destacado em `/torre`, logo abaixo do aviso do admin. Cada usuário pode dispensar o card individualmente.
