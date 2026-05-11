import { Share, Plus, Smartphone, MoreVertical } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: "android" | "ios";
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/40 px-2 py-1 text-xs">
    {children}
  </span>
);

export const InstallInstructionsDialog = ({ open, onOpenChange, defaultTab = "android" }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Como instalar a Torre 24h</DialogTitle>
        <DialogDescription>
          Escolha o seu aparelho para ver os passos.
        </DialogDescription>
      </DialogHeader>
      <Tabs defaultValue={defaultTab} className="mt-2">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="android">
            <Smartphone className="h-4 w-4 mr-1.5" /> Android
          </TabsTrigger>
          <TabsTrigger value="ios">
            <Smartphone className="h-4 w-4 mr-1.5" /> iPhone
          </TabsTrigger>
        </TabsList>

        <TabsContent value="android" className="mt-4">
          <ol className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">1.</span>
              <span>Abra <strong>torredeoracao.lovable.app</strong> no <strong>Chrome</strong> ou <strong>Edge</strong>.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">2.</span>
              <span className="flex items-center gap-2 flex-wrap">
                Toque no menu
                <Chip><MoreVertical className="h-3.5 w-3.5" /> três pontos</Chip>
                no canto superior direito.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">3.</span>
              <span>Toque em <strong>Instalar app</strong> (ou <strong>Adicionar à tela inicial</strong>) e confirme.</span>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground mt-3">
            Se aparecer um banner "Instalar" automaticamente, pode tocar direto nele.
          </p>
        </TabsContent>

        <TabsContent value="ios" className="mt-4">
          <ol className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">1.</span>
              <span>Abra <strong>torredeoracao.lovable.app</strong> no <strong>Safari</strong>.</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">2.</span>
              <span className="flex items-center gap-2 flex-wrap">
                Toque em
                <Chip><Share className="h-3.5 w-3.5" /> Compartilhar</Chip>
                na barra inferior.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-semibold text-secondary shrink-0">3.</span>
              <span className="flex items-center gap-2 flex-wrap">
                Role e toque em
                <Chip><Plus className="h-3.5 w-3.5" /> Adicionar à Tela de Início</Chip>
                e confirme.
              </span>
            </li>
          </ol>
          <p className="text-xs text-muted-foreground mt-3">
            Precisa estar no <strong>Safari</strong>. Em outros navegadores do iPhone o botão não aparece.
          </p>
        </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>
);
