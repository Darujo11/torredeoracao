// Item do menu para instalar o PWA. Some apenas quando já está instalado.
import { Download } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";

export const InstallAppMenuItem = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();

  if (isStandalone) return null;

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
    toast("Para instalar o app", {
      description: isIOS
        ? 'Abra o menu Compartilhar e toque em "Adicionar à Tela de Início".'
        : 'Abra o menu do navegador e toque em "Instalar app".',
    });
  };

  return (
    <DropdownMenuItem onSelect={handleClick}>
      <Download className="mr-2 h-4 w-4" /> Baixar app
    </DropdownMenuItem>
  );
};
