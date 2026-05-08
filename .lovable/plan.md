## Objetivo

No hero da Torre 24h, exibir o vídeo conforme o gênero do usuário logado:
- Nome feminino → vídeo atual da mulher (já no site)
- Nome masculino → novo vídeo enviado em anexo
- Sem login / nome ambíguo → vídeo padrão (feminino, como hoje)

Ambos otimizados, com `loop`, `muted`, `autoplay` e `playsInline`.

## Como detectar o gênero

Não há campo `gender` no perfil — adicionar campo no banco seria uma mudança grande. Vou usar **heurística pelo primeiro nome em português**, executada no client:

- Termina em `a`, `e` átonos típicos femininos → feminino (Maria, Ana, Beatriz…)
- Termina em `o`, consoante típica masculina → masculino (João, Pedro, Lucas…)
- Lista de exceções conhecidas (masculinos terminados em "a": Joshua, Josué, Elias, Tobias, Zacarias, Matias, Isaías, Jeremias, Aquila; femininos terminados em "o": Isadoro? — raros; etc.)
- Fallback: feminino (mantém o vídeo atual)

A função fica em `src/lib/gender.ts` para ser testável e reutilizável.

## Vídeo masculino — otimização

O upload `hf_2026…mp4` será processado com ffmpeg para casar com o padrão do `torre-hero.mp4` atual (≈360 KB, sem áudio, H.264 + VP9/WebM, ~720p, ~24 fps, CRF alto):

```text
public/
  torre-hero.mp4         (feminino, já existe)
  torre-hero.webm        (feminino, já existe)
  torre-hero-poster.jpg  (feminino, já existe)
  torre-hero-m.mp4       (novo, masculino)
  torre-hero-m.webm      (novo, masculino)
  torre-hero-m-poster.jpg(novo, masculino — frame extraído)
```

Comandos (resumo):
- `ffmpeg -i in.mp4 -an -vf "scale=-2:720,fps=24" -c:v libx264 -crf 30 -preset slow -movflags +faststart torre-hero-m.mp4`
- `ffmpeg -i in.mp4 -an -vf "scale=-2:720,fps=24" -c:v libvpx-vp9 -b:v 0 -crf 36 torre-hero-m.webm`
- `ffmpeg -i in.mp4 -ss 1 -frames:v 1 -vf "scale=-2:720" torre-hero-m-poster.jpg`

Meta de tamanho: cada arquivo < 600 KB.

## Mudanças no `Torre.tsx`

1. `TorreHero` recebe `gender: "f" | "m"`.
2. Em `Torre`, ler `user_metadata.full_name` (ou consultar `profiles.full_name` se necessário) e passar `detectGender(firstName)` ao hero.
3. O `<video>` troca `src` e `poster` conforme `gender`. Adicionar `key={gender}` para forçar remount quando mudar (evita ficar em frame antigo após login).
4. Manter `loop muted autoplay playsInline preload="metadata"` e o fallback `prefers-reduced-motion`.

## Arquivos a criar/editar

- criar `src/lib/gender.ts` (`detectGender(name)`)
- criar `public/torre-hero-m.mp4`, `public/torre-hero-m.webm`, `public/torre-hero-m-poster.jpg`
- editar `src/pages/Torre.tsx` (passar gender ao hero, remount por key)

## Fora do escopo

- Adicionar coluna `gender` no banco / tela para o usuário escolher manualmente.
- Trocar vídeos em outras páginas.
