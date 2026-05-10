import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { BibleVersion } from "./use-version";

export type FavoriteKind = "verse" | "chapter";

export interface BibleFavorite {
  id: string;
  user_id: string;
  kind: FavoriteKind;
  version: BibleVersion;
  abbrev: string;
  book_name: string;
  chapter: number;
  number: number | null;
  text_snippet: string | null;
  note: string | null;
  created_at: string;
}

export interface FavoritePayload {
  kind: FavoriteKind;
  version: BibleVersion;
  abbrev: string;
  book_name: string;
  chapter: number;
  number?: number | null;
  text_snippet?: string | null;
}

const favKey = (
  kind: FavoriteKind,
  version: BibleVersion,
  abbrev: string,
  chapter: number,
  number?: number | null,
) => `${kind}:${version}:${abbrev}:${chapter}:${number ?? "_"}`;

// Listener simples para sincronizar entre componentes na mesma sessão
type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());

let cache: BibleFavorite[] | null = null;
let inflight: Promise<BibleFavorite[]> | null = null;

async function loadFromDb(userId: string): Promise<BibleFavorite[]> {
  const { data, error } = await supabase
    .from("bible_favorites" as any)
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as BibleFavorite[];
}

export function useFavorites() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [favorites, setFavorites] = useState<BibleFavorite[]>(cache ?? []);
  const [loading, setLoading] = useState(!cache);

  const refresh = useCallback(async () => {
    if (!user) {
      cache = [];
      setFavorites([]);
      setLoading(false);
      emit();
      return;
    }
    setLoading(true);
    try {
      const list = await loadFromDb(user.id);
      cache = list;
      setFavorites(list);
      emit();
    } catch (err: any) {
      console.warn("[favorites] load:", err?.message ?? err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const sub: Listener = () => setFavorites(cache ?? []);
    listeners.add(sub);
    return () => { listeners.delete(sub); };
  }, []);

  useEffect(() => {
    if (!user) {
      cache = [];
      setFavorites([]);
      setLoading(false);
      return;
    }
    if (cache && cache[0]?.user_id === user.id) {
      setFavorites(cache);
      setLoading(false);
      return;
    }
    if (!inflight) {
      inflight = loadFromDb(user.id)
        .then((list) => {
          cache = list;
          emit();
          return list;
        })
        .finally(() => { inflight = null; });
    }
    inflight
      .then((list) => { setFavorites(list); })
      .catch((e) => console.warn("[favorites] init:", e?.message ?? e))
      .finally(() => setLoading(false));
  }, [user]);

  const isFavorite = useCallback(
    (kind: FavoriteKind, version: BibleVersion, abbrev: string, chapter: number, number?: number | null) => {
      const k = favKey(kind, version, abbrev, chapter, number);
      return favorites.some(
        (f) => favKey(f.kind, f.version, f.abbrev, f.chapter, f.number) === k,
      );
    },
    [favorites],
  );

  const findFavorite = useCallback(
    (kind: FavoriteKind, version: BibleVersion, abbrev: string, chapter: number, number?: number | null) => {
      const k = favKey(kind, version, abbrev, chapter, number);
      return favorites.find(
        (f) => favKey(f.kind, f.version, f.abbrev, f.chapter, f.number) === k,
      ) ?? null;
    },
    [favorites],
  );

  const remove = useCallback(async (id: string) => {
    const prev = cache ?? [];
    cache = prev.filter((f) => f.id !== id);
    setFavorites(cache);
    emit();
    const { error } = await supabase.from("bible_favorites" as any).delete().eq("id", id);
    if (error) {
      cache = prev;
      setFavorites(cache);
      emit();
      toast.error("Não foi possível remover");
    }
  }, []);

  const toggle = useCallback(async (payload: FavoritePayload) => {
    if (!user) {
      toast("Faça login para favoritar");
      navigate("/login");
      return;
    }
    const existing = findFavorite(
      payload.kind, payload.version, payload.abbrev, payload.chapter, payload.number ?? null,
    );
    if (existing) {
      await remove(existing.id);
      toast("Removido dos favoritos");
      return;
    }
    // Otimista
    const tempId = `tmp-${Date.now()}`;
    const optimistic: BibleFavorite = {
      id: tempId,
      user_id: user.id,
      kind: payload.kind,
      version: payload.version,
      abbrev: payload.abbrev,
      book_name: payload.book_name,
      chapter: payload.chapter,
      number: payload.number ?? null,
      text_snippet: payload.text_snippet ?? null,
      note: null,
      created_at: new Date().toISOString(),
    };
    const prev = cache ?? [];
    cache = [optimistic, ...prev];
    setFavorites(cache);
    emit();

    const { data, error } = await supabase
      .from("bible_favorites" as any)
      .insert({
        user_id: user.id,
        kind: payload.kind,
        version: payload.version,
        abbrev: payload.abbrev,
        book_name: payload.book_name,
        chapter: payload.chapter,
        number: payload.number ?? null,
        text_snippet: payload.text_snippet ?? null,
      } as any)
      .select("*")
      .single();

    if (error) {
      cache = prev;
      setFavorites(cache);
      emit();
      toast.error(error.message ?? "Não foi possível favoritar");
      return;
    }
    cache = [(data as unknown as BibleFavorite), ...prev];
    setFavorites(cache);
    emit();
    toast.success("Adicionado aos favoritos ⭐");
  }, [user, navigate, findFavorite, remove]);

  return { favorites, loading, isFavorite, findFavorite, toggle, remove, refresh };
}
