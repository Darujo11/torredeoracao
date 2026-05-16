// Limpa caches/SW e recarrega o app na versão mais recente.
import { toast } from "sonner";
import { APP_VERSION } from "./app-version";

const VERSION_KEY = "app:version";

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
    try { localStorage.setItem(VERSION_KEY, APP_VERSION); } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(Date.now()));
    window.location.replace(url.toString());
  }
}

// Roda no boot: se a versão guardada for diferente da atual, força refresh uma vez.
export function ensureLatestVersion() {
  try {
    const stored = localStorage.getItem(VERSION_KEY);
    if (!stored) {
      localStorage.setItem(VERSION_KEY, APP_VERSION);
      return;
    }
    if (stored !== APP_VERSION) {
      // Evita loop caso o reload caia na mesma versão por algum motivo
      localStorage.setItem(VERSION_KEY, APP_VERSION);
      void forceAppRefresh();
    }
  } catch {
    // localStorage indisponível — ignora
  }
}
