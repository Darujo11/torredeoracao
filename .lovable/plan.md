## Mudança

Aplicar um efeito de **brilho dourado pulsante** na palavra "Oração" do título `A Torre de Oração` na página `/torre` (componente `TorreHero` em `src/pages/Torre.tsx`, linha 529).

## Implementação

1. Em `tailwind.config.ts`, adicionar uma keyframe nova `gold-glow` que faz o `text-shadow` pulsar entre dois estados (sutil → intenso) usando `hsl(var(--secondary))`. Período ~3s, `ease-in-out infinite`. Registrar como `animation: { "gold-glow": "gold-glow 3s ease-in-out infinite" }`.

2. Em `src/pages/Torre.tsx`, trocar:
   ```
   <span className="text-gold">Oração</span>
   ```
   por:
   ```
   <span className="text-gold animate-gold-glow bg-clip-text">Oração</span>
   ```
   (mantém `text-gold` que já é o gradiente dourado existente; o `text-shadow` do keyframe gera o halo).

3. Sem mexer em mais nada (drop-shadow do `<h1>` continua para legibilidade sobre a imagem).

## Visual esperado

- Halo dourado quente em torno das letras, intensificando e diminuindo lentamente — efeito "vela/candeeiro" combinando com o tema da Torre.
- Não distrai (3s de ciclo, opacidade controlada), mas chama o olhar para a palavra-chave.
