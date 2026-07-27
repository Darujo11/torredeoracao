import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { computeStreak } from "../lib/prayer-data";
import { STREAK_MILESTONES, nextMilestone, previousMilestoneDays, progressToNext } from "../lib/streak-milestones";
import { getAchievements } from "../lib/achievements";
import { jointStreak } from "../lib/partnerships";

// Helper: gera um ISO timestamp para N dias atrás no fuso local
function daysAgo(n: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

describe("computeStreak", () => {
  describe("base cases", () => {
    it("retorna 0 para array vazio", () => {
      expect(computeStreak([])).toBe(0);
    });

    it("retorna 0 quando última oração foi antes de ontem", () => {
      expect(computeStreak([daysAgo(2)])).toBe(0);
    });

    it("retorna 0 para streak quebrado (lacuna de 1 dia)", () => {
      // Orou há 4 e 2 dias, não há 3 ou 1 dia
      expect(computeStreak([daysAgo(2), daysAgo(4)])).toBe(0);
    });
  });

  describe("oração recente", () => {
    it("retorna 1 quando só orou hoje", () => {
      expect(computeStreak([daysAgo(0)])).toBe(1);
    });

    it("retorna 1 quando só orou ontem (bug original: retornava 0)", () => {
      expect(computeStreak([daysAgo(1)])).toBe(1);
    });

    it("conta múltiplas orações no mesmo dia como 1", () => {
      // Duas orações hoje (horários diferentes)
      const d = new Date();
      d.setHours(8, 0, 0, 0);
      const morning = d.toISOString();
      d.setHours(20, 0, 0, 0);
      const evening = d.toISOString();
      expect(computeStreak([morning, evening])).toBe(1);
    });
  });

  describe("sequências contínuas", () => {
    it("conta 7 dias seguidos terminando hoje", () => {
      const ts = Array.from({ length: 7 }, (_, i) => daysAgo(i));
      expect(computeStreak(ts)).toBe(7);
    });

    it("conta 7 dias seguidos terminando ontem (usuário não orou hoje ainda)", () => {
      // Dia 0 (hoje) ausente, dias 1–7 presentes → streak = 7
      const ts = Array.from({ length: 7 }, (_, i) => daysAgo(i + 1));
      expect(computeStreak(ts)).toBe(7);
    });

    it("interrompe contagem no primeiro dia ausente", () => {
      // Orou hoje e nos últimos 3 dias, mas não há 4 dias atrás
      const ts = [daysAgo(0), daysAgo(1), daysAgo(2), daysAgo(3), daysAgo(5)];
      expect(computeStreak(ts)).toBe(4);
    });

    it("ignora dias futuros (só conta para trás)", () => {
      const future = new Date();
      future.setDate(future.getDate() + 1);
      future.setHours(10, 0, 0, 0);
      const ts = [future.toISOString(), daysAgo(0), daysAgo(1)];
      expect(computeStreak(ts)).toBe(2);
    });
  });

  describe("edge cases de data", () => {
    it("ordem dos timestamps não afeta o resultado", () => {
      const ascending = [daysAgo(2), daysAgo(1), daysAgo(0)];
      const descending = [daysAgo(0), daysAgo(1), daysAgo(2)];
      expect(computeStreak(ascending)).toBe(computeStreak(descending));
    });
  });
});

describe("jointStreak", () => {
  it("retorna 0 quando nenhum dos dois orou recentemente", () => {
    const my = new Set<string>([new Date(daysAgo(3)).toDateString()]);
    const their = new Set<string>([new Date(daysAgo(4)).toDateString()]);
    expect(jointStreak(my, their)).toBe(0);
  });

  it("retorna 0 quando só um dos dois orou ontem", () => {
    const my = new Set<string>([new Date(daysAgo(1)).toDateString()]);
    const their = new Set<string>([new Date(daysAgo(3)).toDateString()]);
    expect(jointStreak(my, their)).toBe(0);
  });

  it("conta dias em que ambos oraram (terminando ontem)", () => {
    const days = Array.from({ length: 3 }, (_, i) =>
      new Date(daysAgo(i + 1)).toDateString()
    );
    const my = new Set<string>(days);
    const their = new Set<string>(days);
    expect(jointStreak(my, their)).toBe(3);
  });

  it("conta dias em que ambos oraram (incluindo hoje)", () => {
    const days = Array.from({ length: 3 }, (_, i) =>
      new Date(daysAgo(i)).toDateString()
    );
    const my = new Set<string>(days);
    const their = new Set<string>(days);
    expect(jointStreak(my, their)).toBe(3);
  });
});

describe("streak milestones", () => {
  describe("nextMilestone", () => {
    it("retorna o primeiro marco para streak 0", () => {
      expect(nextMilestone(0)?.days).toBe(3);
    });

    it("retorna null quando streak supera todos os marcos", () => {
      expect(nextMilestone(365)).toBeNull();
    });

    it("não conta o marco atual (streak exato = passou, não é próximo)", () => {
      // Streak 7 → próximo é 14, não 7
      expect(nextMilestone(7)?.days).toBe(14);
    });

    it("retorna próximo marco acima do streak atual", () => {
      expect(nextMilestone(10)?.days).toBe(14);
      expect(nextMilestone(14)?.days).toBe(21);
      expect(nextMilestone(99)?.days).toBe(100);
    });
  });

  describe("previousMilestoneDays", () => {
    it("retorna 0 para streak abaixo do primeiro marco", () => {
      expect(previousMilestoneDays(0)).toBe(0);
      expect(previousMilestoneDays(2)).toBe(0);
    });

    it("retorna o marco atingido mais recente", () => {
      expect(previousMilestoneDays(3)).toBe(3);
      expect(previousMilestoneDays(10)).toBe(7);
      expect(previousMilestoneDays(365)).toBe(365);
    });
  });

  describe("progressToNext", () => {
    it("retorna 100% e remaining 0 quando todos os marcos foram atingidos", () => {
      const { pct, remaining, next } = progressToNext(365);
      expect(pct).toBe(100);
      expect(remaining).toBe(0);
      expect(next).toBeNull();
    });

    it("calcula percentual corretamente entre marcos", () => {
      // Entre 7 e 14 dias — no dia 10 = 3 de 7 = 42%
      const { pct, remaining } = progressToNext(10);
      expect(pct).toBe(Math.round((3 / 7) * 100));
      expect(remaining).toBe(4);
    });

    it("streak 0: 0% até o primeiro marco (3 dias)", () => {
      const { pct, remaining, next } = progressToNext(0);
      expect(next?.days).toBe(3);
      expect(remaining).toBe(3);
      expect(pct).toBe(0);
    });

    it("streak exatamente no marco: 100% do span anterior concluído", () => {
      // streak 7 → entre 7 e 14; já saiu de 7, então done=0 → 0%
      const { pct, remaining } = progressToNext(7);
      expect(remaining).toBe(7);
      expect(pct).toBe(0);
    });
  });
});

describe("getAchievements", () => {
  const noSlots: { startMinutes: number }[] = [];

  it("todos bloqueados para usuário novo (streak=0, sem turnos, sem apoios)", () => {
    const result = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 0 });
    expect(result.every((a) => !a.earned)).toBe(true);
  });

  describe("badges de streak", () => {
    it("desbloqueia 'Primeira fagulha' com streak >= 3", () => {
      const r = getAchievements({ streak: 3, mySlots: noSlots, supportedCount: 0 });
      const badge = r.find((a) => a.id === "streak-3");
      expect(badge?.earned).toBe(true);
    });

    it("não desbloqueia 'Semana de fogo' com streak 6", () => {
      const r = getAchievements({ streak: 6, mySlots: noSlots, supportedCount: 0 });
      const badge = r.find((a) => a.id === "streak-7");
      expect(badge?.earned).toBe(false);
    });

    it("desbloqueia todos os marcos abaixo do streak atual", () => {
      const r = getAchievements({ streak: 30, mySlots: noSlots, supportedCount: 0 });
      const earned = r.filter((a) => a.id.startsWith("streak-") && a.earned);
      // 3, 7, 14, 21, 30 → 5 badges
      expect(earned.length).toBe(5);
    });
  });

  describe("badge Sentinela da Madrugada", () => {
    it("não ganha sem turnos", () => {
      const r = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 0 });
      expect(r.find((a) => a.id === "sentinela-madrugada")?.earned).toBe(false);
    });

    it("ganha com turno entre 00h e 04h45 (startMinutes < 300)", () => {
      const r = getAchievements({ streak: 0, mySlots: [{ startMinutes: 180 }], supportedCount: 0 });
      expect(r.find((a) => a.id === "sentinela-madrugada")?.earned).toBe(true);
    });

    it("não ganha com turno às 05h00 (startMinutes = 300)", () => {
      const r = getAchievements({ streak: 0, mySlots: [{ startMinutes: 300 }], supportedCount: 0 });
      expect(r.find((a) => a.id === "sentinela-madrugada")?.earned).toBe(false);
    });

    it("ganha com turno à meia-noite (startMinutes = 0)", () => {
      const r = getAchievements({ streak: 0, mySlots: [{ startMinutes: 0 }], supportedCount: 0 });
      expect(r.find((a) => a.id === "sentinela-madrugada")?.earned).toBe(true);
    });
  });

  describe("badge Coração Disponível", () => {
    it("não ganha com 0 pedidos apoiados", () => {
      const r = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 0 });
      expect(r.find((a) => a.id === "coracao-disponivel")?.earned).toBe(false);
    });

    it("ganha com pelo menos 1 pedido apoiado", () => {
      const r = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 1 });
      expect(r.find((a) => a.id === "coracao-disponivel")?.earned).toBe(true);
    });
  });

  describe("badge Guardião dos Turnos", () => {
    it("não ganha com 2 turnos", () => {
      const slots = [{ startMinutes: 0 }, { startMinutes: 60 }];
      const r = getAchievements({ streak: 0, mySlots: slots, supportedCount: 0 });
      expect(r.find((a) => a.id === "guardiao-turnos")?.earned).toBe(false);
    });

    it("ganha com exatamente 3 turnos", () => {
      const slots = [{ startMinutes: 0 }, { startMinutes: 60 }, { startMinutes: 120 }];
      const r = getAchievements({ streak: 0, mySlots: slots, supportedCount: 0 });
      expect(r.find((a) => a.id === "guardiao-turnos")?.earned).toBe(true);
    });

    it("critério exibe min(slots, 3)/3", () => {
      const slots5 = Array.from({ length: 5 }, (_, i) => ({ startMinutes: i * 60 }));
      const r = getAchievements({ streak: 0, mySlots: slots5, supportedCount: 0 });
      expect(r.find((a) => a.id === "guardiao-turnos")?.criterion).toBe("3/3");
    });

    it("critério mostra progresso quando não ganhou", () => {
      const slots = [{ startMinutes: 0 }, { startMinutes: 60 }];
      const r = getAchievements({ streak: 0, mySlots: slots, supportedCount: 0 });
      expect(r.find((a) => a.id === "guardiao-turnos")?.criterion).toBe("2/3");
    });
  });

  // Derivado de STREAK_MILESTONES de propósito: adicionar um marco novo não deve
  // quebrar este teste — ele existe para garantir que nenhum badge se perca ou
  // apareça duplicado, não para congelar a quantidade.
  it("total de badges = um por marco de ofensiva + os 3 temáticos", () => {
    const r = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 0 });
    expect(r.length).toBe(STREAK_MILESTONES.length + 3);
  });

  it("cada marco de ofensiva vira exatamente um badge, sem ids repetidos", () => {
    const r = getAchievements({ streak: 0, mySlots: noSlots, supportedCount: 0 });
    expect(r.map((a) => a.id)).toEqual([
      ...STREAK_MILESTONES.map((m) => `streak-${m.days}`),
      "sentinela-madrugada",
      "coracao-disponivel",
      "guardiao-turnos",
    ]);
    expect(new Set(r.map((a) => a.id)).size).toBe(r.length);
  });
});
