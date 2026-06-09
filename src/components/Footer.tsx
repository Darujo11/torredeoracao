import { Calendar, Facebook, Instagram, MapPin, User } from "lucide-react";
import logo from "@/assets/logo-vida-nova.png";
import { APP_VERSION } from "@/lib/app-version";

const ADDRESS = "Av. Carlos Alberto Chebabe, 566 — Guarus, Campos dos Goytacazes-RJ";
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`;

export const Footer = () => {
  const year = new Date().getFullYear();
  return (
    <footer
      aria-label="Rodapé"
      className="mt-16 border-t border-border/40 bg-background/60"
    >
      <div className="container grid gap-8 px-4 py-10 pb-24 md:grid-cols-3 md:pb-10">
        <div className="flex flex-col items-center gap-3 text-center md:items-start md:text-left">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[hsl(40_30%_96%)] ring-1 ring-secondary/40 shadow-[0_0_12px_hsl(var(--secondary)/0.35)]">
              <img
                src={logo}
                alt="Vida Nova Guarus"
                loading="lazy"
                decoding="async"
                className="h-11 w-11 object-contain"
              />
            </span>
            <span className="font-serif text-lg font-semibold text-gold">
              Vida Nova Guarus
            </span>
          </div>
          <p className="max-w-xs text-sm text-muted-foreground">
            Comunidade evangélica em Campos dos Goytacazes-RJ. Cultos focados em
            Palavra, comunhão e adoração.
          </p>
        </div>

        <address className="flex flex-col items-center gap-3 not-italic text-sm text-muted-foreground md:items-start">
          <a
            href={MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-2 hover:text-secondary transition-colors"
          >
            <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-secondary" />
            <span>Av. Carlos Alberto Chebabe, 566 — Guarus, Campos dos Goytacazes-RJ</span>
          </a>
          <div className="flex items-start gap-2">
            <Calendar className="h-4 w-4 mt-0.5 shrink-0 text-secondary" />
            <span>Cultos aos domingos e quartas-feiras</span>
          </div>
          <div className="flex items-start gap-2">
            <User className="h-4 w-4 mt-0.5 shrink-0 text-secondary" />
            <span>Pr. Eliab Corrêa</span>
          </div>
        </address>

        <div className="flex flex-col items-center gap-3 md:items-end">
          <span className="text-sm font-medium text-foreground">Siga-nos</span>
          <div className="flex items-center gap-3">
            <a
              href="https://www.instagram.com/vng_guarus/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/50 text-muted-foreground transition hover:bg-secondary/10 hover:text-secondary"
            >
              <Instagram className="h-5 w-5" />
            </a>
            <a
              href="https://www.facebook.com/guarus.vng.9/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/50 text-muted-foreground transition hover:bg-secondary/10 hover:text-secondary"
            >
              <Facebook className="h-5 w-5" />
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-border/30">
        <div className="container px-4 py-4 flex flex-col items-center gap-1 text-center text-xs text-muted-foreground">
          <span>© {year} Vida Nova Guarus — Torre de Oração 24h · v{APP_VERSION}</span>
          <span>
            Feito com ❤️ por{" "}
            <a
              href={`https://wa.me/5522999491428?text=${encodeURIComponent("[T.O] - Olá, gostaria de saber mais.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-secondary/80 hover:text-secondary transition-colors underline-offset-2 hover:underline"
            >
              Fabio Ventura
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};
