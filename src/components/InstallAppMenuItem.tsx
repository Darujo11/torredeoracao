// Item do menu para instalar o PWA. Some quando já instalado.
import { useState } from "react";
import { Download, Share, Plus } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";

export const InstallAppMenuItem = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const [showIOS, setShowIOS] = useState(false);

  if (isStandalone) return null;
  // Em desktop sem suporte e sem ser iOS, esconde para não confundir
  if (!canInstall && !isIOS) return null;

  const handleClick = async (e: Event) => {
    e.preventDefault();
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("App instalado!");
      } else if (outcome === "dismissed") {
        toast("Você pode instalar mais tarde pelo menu.");
      }
    } else if (isIOS) {
      setShowIOS(true);
    }
  };

  return (
    <>
      <DropdownMenuItem onSelect={handleClick}>
        <Download className="mr-2 h-4 w-4" /> Baixar app
      </DropdownMenuItem>

      <Dialog open={showIOS} onOpenChange={setShowIOS}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instalar no iPhone / iPad</DialogTitle>
            <DialogDescription>
              No Safari, siga estes passos para adicionar a Torre 24h à tela de início:
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">1.</span>
              <span className="flex items-center gap-2 flex-wrap">
                Toque no botão
                <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/40 px-2 py-1">
                  <Share className="h-4 w-4" /> Compartilhar
                </span>
                na barra inferior do Safari.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">2.</span>
              <span className="flex items-center gap-2 flex-wrap">
                Role e toque em
                <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/40 px-2 py-1">
                  <Plus className="h-4 w-4" /> Adicionar à Tela de Início
                </span>
                .
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">3.</span>
              <span>Confirme em <strong>Adicionar</strong>. Pronto, o ícone aparece como um app de verdade.</span>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground">
            Importante: precisa estar no <strong>Safari</strong>. Em outros navegadores do iPhone (Chrome, Firefox), o botão "Adicionar à Tela de Início" não aparece.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
};
