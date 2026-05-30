// Item do menu para instalar o PWA. Sempre visível (admin incluso).
import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { InstallInstructionsDialog } from "@/components/InstallInstructionsDialog";

export const InstallAppMenuItem = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const [showDialog, setShowDialog] = useState(false);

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

    setShowDialog(true);
  };

  return (
    <>
      <DropdownMenuItem onSelect={handleClick}>
        <Download className="mr-2 h-4 w-4" /> Baixar app
      </DropdownMenuItem>
      <InstallInstructionsDialog
        open={showDialog}
        onOpenChange={setShowDialog}
        defaultTab={isIOS ? "ios" : "android"}
      />
    </>
  );
};
