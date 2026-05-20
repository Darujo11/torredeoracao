1. **Bumpar versão** em `src/lib/app-version.ts`: `1.3.0` → `1.4.0`.

2. **Mostrar versão no popup do perfil (Header dropdown)** em `src/components/Header.tsx`:
   - Importar `APP_VERSION` de `@/lib/app-version`.
   - Inserir, logo antes do `DropdownMenuItem` do "Sair" (linha 126), um `<DropdownMenuSeparator />` seguido de uma `<div className="px-2 py-1.5 text-[11px] text-muted-foreground">Versão {APP_VERSION}</div>`.

A versão na página `/perfil` já está visível abaixo do email (não muda).