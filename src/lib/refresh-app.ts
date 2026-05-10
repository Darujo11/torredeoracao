// Limpa caches/SW e recarrega o app na versão mais recente.
import { toast } from "sonner";

export async function forceAppRefresh() {
  toast.loading("Atualizando versão do app…", { id: "app-refresh" });
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch (e) {
    console.warn("refresh cleanup failed", e);
  } finally {
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(Date.now()));
    window.location.replace(url.toString());
  }
}
