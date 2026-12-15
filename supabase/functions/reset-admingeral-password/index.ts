// Desativada em 2026-12-15: era um script de uso único, acessível sem login,
// que recriava admingeral@torre.local com senha fixa. Não reative.
// Publicada com verify_jwt = true.
Deno.serve(() =>
  new Response(JSON.stringify({ error: "Função desativada" }), {
    status: 410,
    headers: { "Content-Type": "application/json" },
  })
);
