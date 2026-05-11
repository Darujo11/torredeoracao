import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Duração de turno em minutos. Atualizada via realtime + leitura inicial.
let _duration = 15;
const listeners = new Set<(d: number) => void>();

export const DEFAULT_SLOT_DURATION = 15;

export const getSlotDuration = () => _duration;

export const setSlotDuration = (d: number) => {
  if (!d || d === _duration) return;
  _duration = d;
  listeners.forEach((fn) => fn(d));
};

export const getSlotsPerDay = () => Math.floor(1440 / _duration);

export const isValidDuration = (d: number) =>
  Number.isInteger(d) && d >= 5 && d <= 240 && 1440 % d === 0;

// Sugestões para a UI
export const DURATION_PRESETS = [10, 15, 20, 30, 60];

export async function fetchSlotDuration(): Promise<number> {
  const { data, error } = await supabase
    .from("prayer_settings" as any)
    .select("slot_duration_minutes")
    .eq("id", "global")
    .maybeSingle();
  if (error) {
    console.warn("prayer_settings:", error.message);
    return _duration;
  }
  const d = (data as any)?.slot_duration_minutes ?? DEFAULT_SLOT_DURATION;
  setSlotDuration(d);
  return d;
}

export async function applySlotDuration(newDuration: number) {
  if (!isValidDuration(newDuration)) {
    throw new Error("Duração inválida (precisa ser divisor de 1440, entre 5 e 240).");
  }
  const { error } = await supabase.rpc("reset_prayer_slots" as any, {
    new_duration: newDuration,
  } as any);
  if (error) throw error;
  setSlotDuration(newDuration);
}

export function useSlotDuration() {
  const [duration, setLocal] = useState(_duration);

  useEffect(() => {
    const cb = (d: number) => setLocal(d);
    listeners.add(cb);
    fetchSlotDuration().catch(() => {});
    const channel = supabase
      .channel(`prayer-settings-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "prayer_settings" },
        (payload: any) => {
          const d = payload.new?.slot_duration_minutes;
          if (d) setSlotDuration(d);
        },
      )
      .subscribe();
    return () => {
      listeners.delete(cb);
      supabase.removeChannel(channel);
    };
  }, []);

  return duration;
}
