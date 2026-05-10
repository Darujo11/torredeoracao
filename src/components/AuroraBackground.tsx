// Fundo "aurora" sutil — orbes dourados/azuis em movimento lento.
// fixed atrás de todo o conteúdo, sem interceptar cliques.
export const AuroraBackground = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden"
    >
      {/* Orbe dourado — topo esquerdo */}
      <div
        className="absolute -top-32 -left-40 w-[42rem] h-[42rem] rounded-full blur-3xl mix-blend-screen animate-aurora-drift-1 motion-reduce:animate-none"
        style={{ background: "radial-gradient(circle, hsl(var(--secondary) / 0.22), transparent 65%)" }}
      />
      {/* Orbe azul-aurora — base direita */}
      <div
        className="absolute -bottom-40 -right-32 w-[46rem] h-[46rem] rounded-full blur-3xl mix-blend-screen animate-aurora-drift-2 motion-reduce:animate-none"
        style={{ background: "radial-gradient(circle, hsl(218 70% 55% / 0.20), transparent 65%)" }}
      />
      {/* Orbe dourado claro — centro */}
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[36rem] h-[36rem] rounded-full blur-3xl mix-blend-screen animate-aurora-drift-3 motion-reduce:animate-none"
        style={{ background: "radial-gradient(circle, hsl(43 70% 65% / 0.14), transparent 70%)" }}
      />
    </div>
  );
};
