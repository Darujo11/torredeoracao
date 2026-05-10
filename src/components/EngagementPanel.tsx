import { useEffect, useMemo, useState } from "react";
import {
  fetchEngagementMetrics,
  type EngagementMetrics,
  type MetricPeriods,
} from "@/lib/prayer-data";
import { Heart, HandHeart, MessageCircle, Megaphone, Flame, Activity } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

type MetricKey = "likes" | "prayers" | "comments";

const SERIES_OPTIONS: Record<MetricKey, { label: string; received: keyof PointKeys; sent: keyof PointKeys }> = {
  likes: { label: "Curtidas", received: "likesReceived", sent: "likesSent" },
  prayers: { label: "Orações", received: "prayersReceived", sent: "prayersSent" },
  comments: { label: "Comentários", received: "commentsReceived", sent: "commentsSent" },
};

interface PointKeys {
  likesReceived: number; likesSent: number;
  prayersReceived: number; prayersSent: number;
  commentsReceived: number; commentsSent: number;
}

const KpiTile = ({
  icon: Icon,
  label,
  periods,
  filled,
}: {
  icon: typeof Heart;
  label: string;
  periods: MetricPeriods;
  filled?: boolean;
}) => (
  <div className="rounded-xl border border-border/40 bg-background/30 p-4 flex flex-col gap-2">
    <div className="flex items-center gap-2 text-muted-foreground">
      <Icon className={cn("h-4 w-4 text-secondary", filled && "fill-secondary")} />
      <span className="text-xs uppercase tracking-wider">{label}</span>
    </div>
    <div className="flex items-baseline gap-2">
      <span className="font-serif text-3xl text-foreground">{periods.total}</span>
      {periods.today > 0 && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/20 text-secondary">
          +{periods.today} hoje
        </span>
      )}
    </div>
    <div className="flex gap-2 text-[10px] text-muted-foreground tabular-nums">
      <span>7d <b className="text-foreground/80">{periods.d7}</b></span>
      <span>·</span>
      <span>30d <b className="text-foreground/80">{periods.d30}</b></span>
    </div>
  </div>
);

export function EngagementPanel({ userId }: { userId: string }) {
  const [data, setData] = useState<EngagementMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"7d" | "30d">("30d");
  const [metric, setMetric] = useState<MetricKey>("likes");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchEngagementMetrics(userId)
      .then((d) => { if (alive) setData(d); })
      .catch((e) => console.error("fetchEngagementMetrics:", e))
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [userId]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const slice = range === "7d" ? data.series.slice(-7) : data.series;
    const cfg = SERIES_OPTIONS[metric];
    return slice.map((p) => ({
      label: p.label,
      Recebidas: (p as any)[cfg.received],
      Enviadas: (p as any)[cfg.sent],
    }));
  }, [data, range, metric]);

  if (loading || !data) {
    return (
      <div className="glass rounded-2xl p-6">
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const k = data.kpis;
  const allZero =
    k.likes.received.total + k.likes.sent.total +
    k.prayers.received.total + k.prayers.sent.total +
    k.comments.received.total + k.comments.sent.total +
    k.requestsPublished.total === 0;

  const cfg = SERIES_OPTIONS[metric];

  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-start justify-between gap-3 mb-5 flex-wrap">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-secondary mb-1">Painel</p>
          <h2 className="font-serif text-2xl">Engajamento</h2>
          <p className="text-xs text-muted-foreground mt-1">Como sua presença tem impactado a Torre.</p>
        </div>
        <ToggleGroup
          type="single"
          value={range}
          onValueChange={(v) => v && setRange(v as "7d" | "30d")}
          className="bg-background/30 rounded-lg border border-border/40"
        >
          <ToggleGroupItem value="7d" className="text-xs h-8 px-3">7 dias</ToggleGroupItem>
          <ToggleGroupItem value="30d" className="text-xs h-8 px-3">30 dias</ToggleGroupItem>
        </ToggleGroup>
      </div>

      {allZero ? (
        <p className="text-center text-sm text-muted-foreground py-10">
          Sem dados ainda — interaja na Torre para começar seu histórico.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <KpiTile icon={Heart} label="Curtidas recebidas" periods={k.likes.received} filled />
            <KpiTile icon={Heart} label="Curtidas enviadas" periods={k.likes.sent} />
            <KpiTile icon={HandHeart} label="Oraram por mim" periods={k.prayers.received} filled />
            <KpiTile icon={HandHeart} label="Orei por outros" periods={k.prayers.sent} />
            <KpiTile icon={MessageCircle} label="Comentários recebidos" periods={k.comments.received} filled />
            <KpiTile icon={MessageCircle} label="Comentários enviados" periods={k.comments.sent} />
            <KpiTile icon={Megaphone} label="Pedidos publicados" periods={k.requestsPublished} />
            <div className="rounded-xl border border-border/40 bg-background/30 p-4 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Flame className="h-4 w-4 text-secondary" />
                <span className="text-xs uppercase tracking-wider">Ofensiva</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-3xl text-foreground">{k.streak}</span>
                <span className="text-xs text-muted-foreground">dias</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Activity className="h-3 w-3" />
                <span>{k.activeDays30d}/30 dias ativos</span>
              </div>
              {/* Heatmap mini */}
              <div className="flex flex-wrap gap-[2px] mt-1">
                {data.series.map((p) => (
                  <div
                    key={p.date}
                    title={`${p.label}${p.active ? " · ativo" : ""}`}
                    className={cn(
                      "h-2 w-2 rounded-[2px]",
                      p.active ? "bg-secondary" : "bg-muted/40",
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Seletor de métrica do gráfico */}
          <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Tendência de {cfg.label.toLowerCase()} — {range === "7d" ? "7 dias" : "30 dias"}
            </p>
            <ToggleGroup
              type="single"
              value={metric}
              onValueChange={(v) => v && setMetric(v as MetricKey)}
              className="bg-background/30 rounded-lg border border-border/40"
            >
              {(Object.keys(SERIES_OPTIONS) as MetricKey[]).map((m) => (
                <ToggleGroupItem key={m} value={m} className="text-xs h-8 px-3">
                  {SERIES_OPTIONS[m].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="recvFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--secondary))" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="hsl(var(--secondary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="sentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="Recebidas" stroke="hsl(var(--secondary))" fill="url(#recvFill)" strokeWidth={2} />
                <Area type="monotone" dataKey="Enviadas" stroke="hsl(var(--primary))" fill="url(#sentFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
