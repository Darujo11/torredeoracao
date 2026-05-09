import { Link, useLocation } from "react-router-dom";
import { Flame, Heart, Users, LayoutDashboard } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/torre", label: "Torre", icon: Flame },
  { to: "/pedidos", label: "Pedidos", icon: Heart },
  { to: "/comunidade", label: "Comunidade", icon: Users },
  { to: "/dashboard", label: "Painel", icon: LayoutDashboard },
];

export const MobileTabBar = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith("/login")) return null;

  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 glass border-t border-border/40 safe-bottom"
    >
      <ul className="grid grid-cols-4">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to === "/torre" && pathname === "/");
          return (
            <li key={to}>
              <Link
                to={to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-2.5 min-h-[56px] text-[10px] uppercase tracking-wider transition-colors relative",
                  active ? "text-secondary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "drop-shadow-[0_0_6px_hsl(var(--secondary)/0.6)]")} />
                <span>{label}</span>
                {active && (
                  <span className="absolute top-1 h-1 w-1 rounded-full bg-secondary" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
