import { Share, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const IOSInstallInstructions = ({ open, onOpenChange }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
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
);
