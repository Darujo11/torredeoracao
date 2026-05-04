// Mock data — substituir por chamadas Supabase quando o banco for conectado
export type SlotStatus = "covered" | "empty" | "active";

export interface Intercessor {
  id: string;
  name: string;
}

export interface PrayerSlot {
  index: number; // 0..95
  startMinutes: number; // minutos desde 00:00
  intercessors: Intercessor[];
}

export interface PrayerRequest {
  id: string;
  author: string;
  isAnonymous: boolean;
  title: string;
  description: string;
  category: "Saúde" | "Família" | "Trabalho" | "Espiritual" | "Gratidão" | "Outro";
  supporters: number;
  isPinned?: boolean;
  createdAt: string;
}

const NAMES = [
  "Mariana S.", "Pedro O.", "Ana Clara", "João R.", "Beatriz L.", "Lucas M.",
  "Rute A.", "Davi P.", "Ester C.", "Tiago N.", "Priscila V.", "Samuel B.",
  "Joana F.", "Mateus G.", "Isabela T.", "Caleb H.",
];

export function generateSlots(): PrayerSlot[] {
  const slots: PrayerSlot[] = [];
  for (let i = 0; i < 96; i++) {
    const filled = Math.random() > 0.28;
    const intercessors: Intercessor[] = filled
      ? Array.from({ length: Math.random() > 0.85 ? 2 : 1 }, (_, k) => ({
          id: `${i}-${k}`,
          name: NAMES[(i * 3 + k) % NAMES.length],
        }))
      : [];
    slots.push({ index: i, startMinutes: i * 15, intercessors });
  }
  return slots;
}

export const formatSlotTime = (startMinutes: number) => {
  const h = Math.floor(startMinutes / 60);
  const m = startMinutes % 60;
  const eh = Math.floor((startMinutes + 15) / 60) % 24;
  const em = (startMinutes + 15) % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)} – ${pad(eh)}:${pad(em)}`;
};

export const currentSlotIndex = () => {
  const now = new Date();
  return Math.floor((now.getHours() * 60 + now.getMinutes()) / 15);
};

export const VERSES = [
  { text: "Sobre os teus muros, ó Jerusalém, pus atalaias que todo o dia e toda a noite jamais se calarão.", ref: "Isaías 62:6" },
  { text: "Orai sem cessar.", ref: "1 Tessalonicenses 5:17" },
  { text: "Vigiai e orai, para que não entreis em tentação.", ref: "Mateus 26:41" },
  { text: "Se o Senhor não edificar a casa, em vão trabalham os que a edificam.", ref: "Salmos 127:1" },
  { text: "Buscai ao Senhor enquanto se pode achar, invocai-o enquanto está perto.", ref: "Isaías 55:6" },
  { text: "Sua oração subiu como incenso diante do Senhor.", ref: "Apocalipse 5:8" },
  { text: "As misericórdias do Senhor se renovam a cada manhã.", ref: "Lamentações 3:23" },
  { text: "O Senhor é meu pastor, nada me faltará.", ref: "Salmos 23:1" },
];

export const verseOfDay = () => VERSES[new Date().getDate() % VERSES.length];

export const PRAYER_REQUESTS: PrayerRequest[] = [
  { id: "1", author: "Pastor Daniel", isAnonymous: false, title: "Avivamento na nossa cidade", description: "Que Deus desperte os corações para a oração contínua e o evangelho.", category: "Espiritual", supporters: 47, isPinned: true, createdAt: "2h" },
  { id: "2", author: "Anônimo", isAnonymous: true, title: "Cura para minha mãe", description: "Ela está internada. Peço oração pela cura completa e fortalecimento da fé da família.", category: "Saúde", supporters: 89, createdAt: "5h" },
  { id: "3", author: "Mariana S.", isAnonymous: false, title: "Restauração no casamento", description: "Por sabedoria e reconciliação no meu lar.", category: "Família", supporters: 32, createdAt: "1d" },
  { id: "4", author: "Lucas M.", isAnonymous: false, title: "Gratidão pela nova oportunidade", description: "O Senhor abriu portas no trabalho. Toda glória a Ele!", category: "Gratidão", supporters: 24, createdAt: "1d" },
  { id: "5", author: "Anônimo", isAnonymous: true, title: "Provisão financeira", description: "Atravessando um momento difícil. Peço cobertura em oração.", category: "Trabalho", supporters: 18, createdAt: "2d" },
];
