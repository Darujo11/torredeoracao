// Item do menu para instalar o PWA. Sempre visível (admin incluso).
import { Download } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";

export const InstallAppMenuItem = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();

  const handleClick = async (e: Event) => {
    e.preventDefault();

    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        toast.success("App instalado!");
      } else if (outcome === "dismissed") {
        toast("Você pode instalar mais tarde pelo menu.");
      }
      return;
    }

    if (isStandalone) {
      toast("App já instalado", {
        description: "Você está usando a Torre 24h como app instalado.",
      });
      return;
    }

    toast("Para instalar o app", {
      description: isIOS
        ? 'Toque em Compartilhar e depois em "Adicionar à Tela de Início".'
        : 'Abra este site no Chrome/Edge (Android) ou Safari (iPhone) para instalar.',
    });
  };

  return (
    <DropdownMenuItem onSelect={handleClick}>
      <Download className="mr-2 h-4 w-4" /> Baixar app
    </DropdownMenuItem>
  );
};
