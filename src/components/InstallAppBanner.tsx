import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";

import { cn } from "@/lib/utils";

const DISMISS_KEY = "pwa-install-dismissed-at";
const SESSION_KEY = "pwa-install-shown";
const DISMISS_DAYS = 7;

const isDismissed = () => {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at)) return false;
    return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

export const InstallAppBanner = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState<boolean>(() => isDismissed());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Não mostrar novamente na mesma sessão
    if (sessionStorage.getItem(SESSION_KEY)) return;
    // Aguardar 30s antes de exibir para não interromper o fluxo inicial
    const t = setTimeout(() => {
      setMounted(true);
      try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* storage unavailable */ }
    }, 30_000);
    return () => clearTimeout(t);
  }, []);

  if (!mounted) return null;
  if (isStandalone) return null;
  if (dismissed) return null;
  if (pathname.startsWith("/login")) return null;

  const handleInstall = async () => {
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("App instalado!");
        setDismissed(true);
      }
      return;
    }
    toast("Para instalar o app", {
      description: isIOS
        ? 'Abra o menu Compartilhar e toque em "Adicionar à Tela de Início".'
        : 'Abra o menu do navegador e toque em "Instalar app".',
    });
  };

  const handleDismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
    setDismissed(true);
  };

  return (
    <>
      <div
        className={cn(
          "fixed inset-x-3 z-40 md:left-auto md:right-4 md:bottom-4 md:max-w-sm",
          // No mobile o banner empilha acima da tab bar e do dock do rádio.
          "bottom-[calc(env(safe-area-inset-bottom,0px)+5rem+var(--radio-dock-h,0px))] md:bottom-4",
        )}
      >
        <div className="glass border border-secondary/30 rounded-2xl p-4 shadow-glow flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4">
          <div className="h-10 w-10 rounded-xl bg-gradient-gold text-secondary-foreground flex items-center justify-center shrink-0">
            <Download className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-serif text-sm leading-tight mb-0.5">Instale a Torre 24h no seu celular</p>
            <p className="text-xs text-muted-foreground mb-3">
              Acesso rápido e tela cheia, como um app de verdade.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleInstall}
                className="bg-gradient-gold text-secondary-foreground shadow-glow h-8"
              >
                Instalar
              </Button>
              <Button size="sm" variant="ghost" onClick={handleDismiss} className="h-8">
                Agora não
              </Button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dispensar"
            className="text-muted-foreground hover:text-foreground transition-colors -mt-1 -mr-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      
    </>
  );
};
