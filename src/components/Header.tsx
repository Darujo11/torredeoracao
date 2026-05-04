import { Flame } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const links = [
  { to: "/", label: "Início" },
  { to: "/torre", label: "Torre 24h" },
  { to: "/dashboard", label: "Meu Painel" },
  { to: "/pedidos", label: "Pedidos" },
];

export const Header = () => {
  const { pathname } = useLocation();
  return (
    <header className="sticky top-0 z-50 glass">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <Flame className="h-6 w-6 text-secondary animate-flicker" />
          <span className="font-serif text-xl font-semibold tracking-wide">
            Torre de Oração <span className="text-gold">24h</span>
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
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
        <Link
          to="/login"
          className="text-sm font-medium px-4 py-2 rounded-md bg-gradient-gold text-secondary-foreground shadow-glow hover:opacity-90 transition-opacity"
        >
          Entrar
        </Link>
      </div>
    </header>
  );
};
