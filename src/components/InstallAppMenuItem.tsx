// Item do menu para instalar o PWA. Some quando já instalado.
import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { IOSInstallInstructions } from "@/components/IOSInstallInstructions";

export const InstallAppMenuItem = () => {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const [showIOS, setShowIOS] = useState(false);

  if (isStandalone) return null;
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
      <IOSInstallInstructions open={showIOS} onOpenChange={setShowIOS} />
    </>
  );
};
