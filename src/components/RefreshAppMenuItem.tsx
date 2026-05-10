// Item do menu para forçar atualização do app (limpa cache e recarrega).
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { forceAppRefresh } from "@/lib/refresh-app";

export const RefreshAppMenuItem = () => {
  const [refreshing, setRefreshing] = useState(false);

  const handle = (e: Event) => {
    e.preventDefault();
    if (refreshing) return;
    setRefreshing(true);
    forceAppRefresh();
  };

  return (
    <DropdownMenuItem onSelect={handle} disabled={refreshing}>
      <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
      {refreshing ? "Atualizando…" : "Atualizar app"}
    </DropdownMenuItem>
  );
};
