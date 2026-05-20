Mover o `<AdminAnnouncementBanner />` em `src/pages/Torre.tsx` para baixo do `<TorreHero />`:

- Remover o bloco atual nas linhas 295–297 (que renderiza o banner acima do hero).
- Inserir o banner imediatamente após `<TorreHero gender={gender} />`, dentro de um wrapper `<div className="container px-3 sm:px-6 pt-3"><AdminAnnouncementBanner /></div>`, para que apareça abaixo do hero.

Também aplicar o mesmo padrão consistente na home (`/index`) já feita anteriormente — nenhuma mudança extra é necessária lá.