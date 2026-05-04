import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { PRAYER_REQUESTS } from "@/lib/prayer-data";
import { Heart, Pin } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const CATS = ["Todos", "Saúde", "Família", "Trabalho", "Espiritual", "Gratidão", "Outro"] as const;

const Pedidos = () => {
  const [filter, setFilter] = useState<(typeof CATS)[number]>("Todos");
  const list = filter === "Todos" ? PRAYER_REQUESTS : PRAYER_REQUESTS.filter((r) => r.category === filter);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="container py-12 max-w-4xl">
        <div className="text-center mb-10">
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-2">Mural</p>
          <h1 className="font-serif text-4xl md:text-5xl mb-3">Pedidos de oração</h1>
          <p className="verse text-muted-foreground">
            "Levai as cargas uns dos outros e cumprireis assim a lei de Cristo." — Gálatas 6:2
          </p>
        </div>

        <div className="flex flex-wrap gap-2 justify-center mb-8">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={cn(
                "px-4 py-1.5 rounded-full text-sm transition-all",
                filter === c
                  ? "bg-gradient-gold text-secondary-foreground shadow-glow"
                  : "glass text-muted-foreground hover:text-foreground"
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex justify-end mb-4">
          <Button className="bg-gradient-gold text-secondary-foreground shadow-glow">
            + Novo pedido
          </Button>
        </div>

        <div className="space-y-4">
          {list.map((r) => (
            <article key={r.id} className="glass rounded-xl p-6">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {r.isPinned && <Pin className="h-3.5 w-3.5 text-secondary" />}
                    <span className="text-xs uppercase tracking-wider text-secondary">{r.category}</span>
                    <span className="text-xs text-muted-foreground">• há {r.createdAt}</span>
                  </div>
                  <h3 className="font-serif text-2xl">{r.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">por {r.isAnonymous ? "Anônimo" : r.author}</p>
                </div>
              </div>
              <p className="text-muted-foreground leading-relaxed mb-4">{r.description}</p>
              <Button variant="outline" size="sm" className="glass border-secondary/30">
                <Heart className="mr-2 h-4 w-4 text-secondary" /> Estou orando ({r.supporters})
              </Button>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Pedidos;
