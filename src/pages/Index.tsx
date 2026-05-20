import { Header } from "@/components/Header";
import { PrayerClock } from "@/components/PrayerClock";
import { Button } from "@/components/ui/button";
import { fetchSlotsWithReservations, verseOfDay, type PrayerSlot } from "@/lib/prayer-data";
import { getSlotDuration, getSlotsPerDay, useSlotDuration } from "@/lib/prayer-settings";
import { motion } from "framer-motion";
import { ArrowRight, Flame, Heart, Shield, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import heroImg from "@/assets/torre-hero.jpg";
import { useAuth } from "@/hooks/useAuth";
import { OrphanSlotCallout } from "@/components/OrphanSlotCallout";
import { AdminAnnouncementBanner } from "@/components/AdminAnnouncementBanner";
import { DailyDevotional } from "@/components/DailyDevotional";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const duration = useSlotDuration();
  const [slots, setSlots] = useState<PrayerSlot[]>([]);
  useEffect(() => {
    fetchSlotsWithReservations()
      .then(setSlots)
      .catch((e) => {
        console.error("fetchSlotsWithReservations:", e);
        const dur = getSlotDuration();
        const total = getSlotsPerDay();
        setSlots(Array.from({ length: total }, (_, i) => ({
          id: `local-${i}`, index: i, startMinutes: i * dur, intercessors: [],
        })));
      });
  }, [duration]);
  const verse = verseOfDay();
  const totalSlots = slots.length || getSlotsPerDay();
  const covered = slots.filter((s) => s.intercessors.length > 0).length;
  const pct = totalSlots > 0 ? Math.round((covered / totalSlots) * 100) : 0;

  return (
    <div className="min-h-screen">
      <Header />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <img src={heroImg} alt="Aurora sobre as muralhas" className="w-full h-full object-cover opacity-40" width={1536} height={1024} />
          <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/40 to-background" />
        </div>
        <div className="container py-12 md:py-28 text-center max-w-4xl px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass mb-6 md:mb-8">
              <Flame className="h-4 w-4 text-secondary animate-flicker" />
              <span className="text-[10px] md:text-xs uppercase tracking-[0.25em] text-muted-foreground">
                Vigília Contínua
              </span>
            </div>
            <h1 className="font-serif text-4xl md:text-7xl font-semibold leading-[1.05] mb-5 md:mb-6">
              Uma corrente de oração{" "}
              <span className="text-gold italic">sem cessar</span>
            </h1>
            <p className="verse text-base md:text-2xl text-muted-foreground max-w-2xl mx-auto mb-3">
              "{verse.text}"
            </p>
            <p className="text-sm text-secondary mb-8 md:mb-10">— {verse.ref}</p>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              {user ? (
                <>
                  <Button asChild size="lg" className="bg-gradient-gold text-secondary-foreground shadow-glow hover:opacity-90 h-12 px-8 w-full sm:w-auto">
                    <Link to="/torre">
                      Entrar na Torre 24h <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="h-12 px-8 glass border-secondary/30 w-full sm:w-auto">
                    <Link to="/dashboard">Meu Painel</Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild size="lg" className="bg-gradient-gold text-secondary-foreground shadow-glow hover:opacity-90 h-12 px-8 w-full sm:w-auto">
                    <Link to="/login">
                      Junte-se à Torre <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="h-12 px-8 glass border-secondary/30 w-full sm:w-auto">
                    <Link to="/torre">Ver a Torre 24h</Link>
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* MURAL DE AVISOS */}
      <div className="container px-4 pt-6">
        <AdminAnnouncementBanner />
      </div>

      {/* CLOCK + STATS */}
      <section className="container py-12 md:py-20 px-4">
        <div className="grid lg:grid-cols-2 gap-10 md:gap-16 items-center">
          <div className="max-w-[320px] md:max-w-none mx-auto w-full">
            <PrayerClock slots={slots} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-3">A Torre Agora</p>
            <h2 className="font-serif text-3xl md:text-5xl mb-4 md:mb-6">
              {pct}% das muralhas cobertas
            </h2>
            <p className="text-muted-foreground text-base md:text-lg mb-6 md:mb-8 leading-relaxed">
              {covered} de {totalSlots} turnos preenchidos hoje. Cada {duration} minutos é uma sentinela,
              cada sentinela é uma voz que se ergue diante do Pai.
            </p>
            <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6 md:mb-8">
              <Stat label="Cobertos" value={covered} color="text-success" />
              <Stat label="Vagos" value={totalSlots - covered} color="text-destructive" />
              <Stat label="Total" value={totalSlots} color="text-gold" />
            </div>
            <Button asChild variant="outline" className="glass border-secondary/30 w-full sm:w-auto">
              <Link to="/torre">
                Reservar um horário <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>

            <OrphanSlotCallout
              slots={slots}
              onCover={(s) => navigate(`/torre?reserve=${s.index}`)}
              onSeeAll={() => navigate("/torre")}
              className="mt-6"
            />
          </div>
        </div>
      </section>

      {/* DEVOCIONAL DO DIA */}
      <section className="container py-8 md:py-16 px-4">
        <DailyDevotional />
      </section>

      {/* FEATURES */}
      <section className="container py-12 md:py-20 px-4">
        <div className="text-center max-w-2xl mx-auto mb-10 md:mb-16">
          <h2 className="font-serif text-3xl md:text-5xl mb-4">Sentinelas dos muros</h2>
          <p className="text-muted-foreground text-base md:text-lg">
            Uma plataforma para a igreja que decidiu não se calar — nem de dia, nem de noite.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-4 md:gap-6">
          <Feature icon={Shield} title="Reserve seu turno" text={`Escolha entre ${totalSlots} turnos de ${duration} minutos. Diários, fins de semana ou recorrência personalizada.`} />
          <Feature icon={Heart} title="Mural de pedidos" text="Compartilhe e interceda pelos pedidos da comunidade — público ou anônimo." />
          <Feature icon={Sparkles} title="Vida de oração" text="Acompanhe sua sequência, conquistas espirituais e histórico de fidelidade." />
        </div>
      </section>

      {/* CTA */}
      <section className="container py-12 md:py-24 text-center px-4">
        <div className="glass max-w-3xl mx-auto p-6 md:p-12 rounded-2xl">
          <Flame className="h-10 w-10 text-secondary mx-auto mb-5 md:mb-6 animate-flicker" />
          <h2 className="font-serif text-3xl md:text-5xl mb-4">A Torre aguarda você</h2>
          <p className="verse text-base md:text-lg text-muted-foreground mb-6 md:mb-8">
            "Vigiai e orai, para que não entreis em tentação." — Mateus 26:41
          </p>
          <Button asChild size="lg" className="bg-gradient-gold text-secondary-foreground shadow-glow h-12 px-8 w-full sm:w-auto">
            <Link to={user ? "/torre" : "/login"}>{user ? "Reservar meu turno" : "Quero ser intercessor"}</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border/40 py-8 mt-12">
        <div className="container text-center text-sm text-muted-foreground">
          <p className="verse">"Se o Senhor não edificar a casa, em vão trabalham os que a edificam." — Salmos 127:1</p>
        </div>
      </footer>
    </div>
  );
};

const Stat = ({ label, value, color }: { label: string; value: number; color: string }) => (
  <div className="glass rounded-lg p-4 text-center">
    <div className={`font-serif text-3xl ${color}`}>{value}</div>
    <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1">{label}</div>
  </div>
);

const Feature = ({ icon: Icon, title, text }: { icon: any; title: string; text: string }) => (
  <div className="glass rounded-xl p-5 md:p-8 hover:shadow-glow transition-all">
    <div className="h-10 w-10 md:h-12 md:w-12 rounded-lg bg-gradient-gold flex items-center justify-center mb-4 md:mb-5">
      <Icon className="h-5 w-5 md:h-6 md:w-6 text-secondary-foreground" />
    </div>
    <h3 className="font-serif text-xl md:text-2xl mb-2">{title}</h3>
    <p className="text-muted-foreground text-sm md:text-base leading-relaxed">{text}</p>
  </div>
);

export default Index;
