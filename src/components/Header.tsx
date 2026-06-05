import { LogOut, User as UserIcon } from "lucide-react";
import logo from "@/assets/logo-vida-nova.png";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StreakFlame } from "@/components/StreakFlame";
import { InstallAppMenuItem } from "@/components/InstallAppMenuItem";
import { RefreshAppMenuItem } from "@/components/RefreshAppMenuItem";
import { APP_VERSION } from "@/lib/app-version";

// Cache de módulo: persiste enquanto a aba estiver aberta, sobrevive a remontagens do Header
type ProfileCache = { full_name: string | null; avatar_url: string | null };
const profileCache = new Map<string, ProfileCache>();

const baseLinks = [
  { to: "/torre", label: "Torre 24h" },
  { to: "/pedidos", label: "Pedidos" },
  { to: "/comunidade", label: "Comunidade" },
  { to: "/biblia", label: "Bíblia" },
  { to: "/dashboard", label: "Meu Painel" },
];

export const Header = () => {
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const { isAdmin } = useUserRole();
  const navigate = useNavigate();
  const links = isAdmin ? [...baseLinks, { to: "/admin", label: "Admin" }] : baseLinks;
  const [profile, setProfile] = useState<ProfileCache | null>(
    () => (user ? (profileCache.get(user.id) ?? null) : null)
  );

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    // Aplica cache imediatamente para evitar flash de "I" antes da query retornar
    const cached = profileCache.get(user.id);
    if (cached) setProfile(cached);

    supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          profileCache.set(user.id, data);
          setProfile(data);
        }
      });
  }, [user?.id]);

  const phoneDigits = (user?.email ?? "").split("@")[0].replace(/\D/g, "");
  const rawName = profile?.full_name ?? "";
  const looksLikePhone = rawName && phoneDigits && rawName.replace(/\D/g, "") === phoneDigits;
  const displayName = !rawName || looksLikePhone ? "Intercessor" : rawName;
  const initials = displayName
    .split(/\s+/)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="sticky top-0 z-50 glass">
      <div className="container relative flex h-16 items-center justify-between px-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 group min-w-0">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[hsl(40_30%_96%)] ring-1 ring-secondary/40 shadow-[0_0_12px_hsl(var(--secondary)/0.35)]">
            <img
              src={logo}
              alt="Vida Nova Guarus"
              loading="eager"
              decoding="async"
              className="h-9 w-9 object-contain"
            />
          </span>
          <span className="font-serif text-base sm:text-xl font-semibold tracking-wide truncate">
            <span className="hidden sm:inline">Torre de Oração </span>
            <span className="sm:hidden">Torre </span>
            <span className="text-gold">24h</span>
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-colors",
                pathname === l.to
                  ? "text-secondary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {user && (
          <div className="md:hidden absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 pointer-events-auto">
            <StreakFlame />
          </div>
        )}
        {user ? (
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <StreakFlame />
            </div>
            <DropdownMenu>
            <DropdownMenuTrigger className="outline-none inline-flex items-center justify-center h-11 w-11 rounded-full">
              <Avatar className="h-9 w-9 border border-border/60">
                <AvatarImage src={profile?.avatar_url ?? undefined} alt={profile?.full_name ?? "Perfil"} />
                <AvatarFallback className="bg-gradient-gold text-secondary-foreground text-xs">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="truncate">
                {displayName}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/perfil")}>
                <UserIcon className="mr-2 h-4 w-4" /> Meu perfil
              </DropdownMenuItem>
              <RefreshAppMenuItem />
              <InstallAppMenuItem />
              <DropdownMenuSeparator />
              <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
                Versão {APP_VERSION}
              </div>
              <DropdownMenuItem
                onClick={async () => {
                  navigate("/", { replace: true });
                  await signOut();
                }}
              >
                <LogOut className="mr-2 h-4 w-4" /> Sair
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        ) : (
          <Link
            to="/login"
            className="text-sm font-medium px-4 py-2 rounded-md bg-gradient-gold text-secondary-foreground shadow-glow hover:opacity-90 transition-opacity"
          >
            Entrar
          </Link>
        )}
      </div>
    </header>
  );
};
