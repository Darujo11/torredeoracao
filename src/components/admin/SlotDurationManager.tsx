import { useState } from "react";
import { Clock, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  applySlotDuration,
  DURATION_PRESETS,
  isValidDuration,
  useSlotDuration,
} from "@/lib/prayer-settings";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const SlotDurationManager = () => {
  const current = useSlotDuration();
  const [draft, setDraft] = useState<string>(String(current));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const parsed = Number(draft);
  const valid = isValidDuration(parsed);
  const changed = valid && parsed !== current;
  const slotsCount = valid ? 1440 / parsed : null;

  const apply = async () => {
    setSaving(true);
    try {
      await applySlotDuration(parsed);
      toast.success(`Turnos atualizados para ${parsed} minutos`, {
        description: `${1440 / parsed} turnos foram recriados. As reservas anteriores foram limpas.`,
      });
      setConfirmOpen(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível atualizar a duração");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <h2 className="font-serif text-2xl flex items-center gap-2">
          <Clock className="h-5 w-5 text-secondary" /> Duração dos turnos
        </h2>
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          Atual: <span className="text-gold">{current} min</span> · {1440 / current} turnos/dia
        </span>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Define em quantos minutos cada turno é dividido. Precisa ser um divisor de 1440
        (entre 5 e 240). <strong className="text-destructive">Trocar a duração apaga
        todas as reservas atuais</strong> e recria a grade do zero.
      </p>

      <div className="flex flex-wrap gap-2 mb-4">
        {DURATION_PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDraft(String(d))}
            className={cn(
              "px-3 py-1.5 rounded-full text-sm border transition-colors",
              parsed === d
                ? "border-secondary bg-secondary/15 text-gold"
                : "border-border/60 text-muted-foreground hover:border-secondary/50",
            )}
          >
            {d} min
          </button>
        ))}
      </div>

      <div className="flex items-end gap-3 flex-wrap">
        <div className="flex flex-col gap-1">
          <label className="text-xs uppercase tracking-wider text-muted-foreground">
            Minutos por turno
          </label>
          <Input
            type="number"
            min={5}
            max={240}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-32"
          />
        </div>
        <div className="text-sm text-muted-foreground self-center">
          {valid
            ? <>Resultará em <span className="text-gold">{slotsCount}</span> turnos.</>
            : <span className="text-destructive">Use um divisor de 1440 (ex.: 5, 10, 15, 20, 30, 60, 120).</span>}
        </div>
        <Button
          onClick={() => setConfirmOpen(true)}
          disabled={!changed || saving}
          className="bg-gradient-gold text-secondary-foreground shadow-glow ml-auto"
        >
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Aplicar nova duração
        </Button>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Confirmar mudança
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                A grade da Torre será recriada com <strong>{parsed} minutos</strong> por turno
                ({slotsCount} turnos no dia).
              </span>
              <span className="block text-destructive">
                Todas as reservas atuais serão apagadas e os intercessores precisarão
                reservar novamente.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(e) => { e.preventDefault(); apply(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {saving ? "Aplicando…" : "Sim, recriar a grade"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
