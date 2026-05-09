/**
 * One-shot script: pre-fetches a curated pool of Bible verses from the
 * abibliadigital-compatible API (HTTP-only) and writes a static JSON bundled
 * with the app. Run with: bun scripts/build-verse-pool.ts
 *
 * The output is consumed by VerseRotator.tsx — no runtime network calls.
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const API = "http://167.88.42.134:3000/api";
const VERSIONS = ["nvi", "acf", "aa"] as const;
const OUT = "src/lib/bible/verses-pool.json";

// Map abbrev → display name (for "Salmos 23:1" rendering).
const BOOK_NAMES: Record<string, string> = {
  gn: "Gênesis", ex: "Êxodo", lv: "Levítico", nm: "Números", dt: "Deuteronômio",
  js: "Josué", jz: "Juízes", rt: "Rute", "1sm": "1 Samuel", "2sm": "2 Samuel",
  "1rs": "1 Reis", "2rs": "2 Reis", "1cr": "1 Crônicas", "2cr": "2 Crônicas",
  ne: "Neemias", et: "Ester", "jó": "Jó", sl: "Salmos", pv: "Provérbios",
  ec: "Eclesiastes", ct: "Cânticos", is: "Isaías", jr: "Jeremias",
  lm: "Lamentações", ez: "Ezequiel", dn: "Daniel", os: "Oseias", jl: "Joel",
  am: "Amós", mq: "Miqueias", hc: "Habacuque", sf: "Sofonias", zc: "Zacarias",
  ml: "Malaquias",
  mt: "Mateus", mc: "Marcos", lc: "Lucas", jo: "João", at: "Atos",
  rm: "Romanos", "1co": "1 Coríntios", "2co": "2 Coríntios", gl: "Gálatas",
  ef: "Efésios", fp: "Filipenses", cl: "Colossenses", "1ts": "1 Tessalonicenses",
  "2ts": "2 Tessalonicenses", "1tm": "1 Timóteo", "2tm": "2 Timóteo",
  tt: "Tito", hb: "Hebreus", tg: "Tiago", "1pe": "1 Pedro", "2pe": "2 Pedro",
  "1jo": "1 João", jd: "Judas", ap: "Apocalipse",
};

// Curated pool — intercession, contemplation, hope, surrender. ~200 entries.
const REFS: Array<[string, number, number]> = [
  // Pentateuco
  ["gn", 1, 1], ["gn", 28, 15], ["gn", 50, 20],
  ["ex", 14, 14], ["ex", 15, 2], ["ex", 33, 14],
  ["dt", 6, 5], ["dt", 31, 6], ["dt", 31, 8],
  ["js", 1, 9], ["js", 24, 15],
  // Sabedoria
  ["1sm", 16, 7], ["2sm", 22, 31],
  ["1rs", 19, 12],
  // Salmos (peso forte — vigília)
  ["sl", 1, 1], ["sl", 1, 2], ["sl", 1, 3],
  ["sl", 4, 8], ["sl", 5, 3], ["sl", 8, 3], ["sl", 9, 1],
  ["sl", 16, 8], ["sl", 16, 11], ["sl", 18, 2], ["sl", 18, 28],
  ["sl", 19, 14], ["sl", 23, 1], ["sl", 23, 4], ["sl", 23, 6],
  ["sl", 27, 1], ["sl", 27, 4], ["sl", 27, 14],
  ["sl", 31, 24], ["sl", 32, 8], ["sl", 34, 4], ["sl", 34, 8],
  ["sl", 34, 18], ["sl", 37, 4], ["sl", 37, 5], ["sl", 37, 7],
  ["sl", 40, 1], ["sl", 42, 1], ["sl", 42, 11], ["sl", 46, 1],
  ["sl", 46, 10], ["sl", 51, 10], ["sl", 51, 17], ["sl", 55, 22],
  ["sl", 56, 3], ["sl", 62, 1], ["sl", 62, 5], ["sl", 63, 1],
  ["sl", 63, 6], ["sl", 73, 26], ["sl", 84, 10], ["sl", 86, 5],
  ["sl", 90, 12], ["sl", 91, 1], ["sl", 91, 2], ["sl", 91, 11],
  ["sl", 91, 15], ["sl", 100, 4], ["sl", 103, 1], ["sl", 103, 12],
  ["sl", 107, 1], ["sl", 116, 1], ["sl", 118, 24], ["sl", 119, 11],
  ["sl", 119, 105], ["sl", 121, 1], ["sl", 121, 2], ["sl", 121, 7],
  ["sl", 121, 8], ["sl", 126, 5], ["sl", 130, 5], ["sl", 133, 1],
  ["sl", 138, 8], ["sl", 139, 7], ["sl", 139, 14], ["sl", 139, 23],
  ["sl", 143, 8], ["sl", 145, 18], ["sl", 147, 3], ["sl", 150, 6],
  // Provérbios
  ["pv", 3, 5], ["pv", 3, 6], ["pv", 4, 23], ["pv", 16, 3],
  ["pv", 17, 17], ["pv", 18, 10], ["pv", 18, 24], ["pv", 27, 17],
  // Eclesiastes / Cânticos
  ["ec", 3, 1], ["ec", 3, 11], ["ct", 8, 7],
  // Isaías
  ["is", 6, 8], ["is", 26, 3], ["is", 30, 15], ["is", 40, 29],
  ["is", 40, 31], ["is", 41, 10], ["is", 41, 13], ["is", 43, 1],
  ["is", 43, 2], ["is", 43, 19], ["is", 53, 5], ["is", 54, 10],
  ["is", 55, 6], ["is", 55, 8], ["is", 55, 9], ["is", 58, 6],
  ["is", 60, 1], ["is", 61, 1], ["is", 62, 6],
  // Jeremias / Lamentações
  ["jr", 17, 7], ["jr", 29, 11], ["jr", 29, 12], ["jr", 29, 13],
  ["jr", 31, 3], ["jr", 33, 3],
  ["lm", 3, 22], ["lm", 3, 23], ["lm", 3, 26],
  // Ezequiel / Daniel
  ["ez", 36, 26], ["dn", 6, 10], ["dn", 9, 18],
  // Profetas menores
  ["os", 6, 3], ["jl", 2, 28], ["mq", 6, 8], ["hc", 2, 3],
  ["sf", 3, 17], ["zc", 4, 6], ["ml", 3, 10],
  // Evangelhos
  ["mt", 5, 6], ["mt", 5, 8], ["mt", 5, 14], ["mt", 5, 16],
  ["mt", 6, 6], ["mt", 6, 9], ["mt", 6, 33], ["mt", 7, 7],
  ["mt", 11, 28], ["mt", 11, 29], ["mt", 18, 19], ["mt", 18, 20],
  ["mt", 22, 37], ["mt", 28, 19], ["mt", 28, 20],
  ["mc", 9, 23], ["mc", 10, 27], ["mc", 11, 24],
  ["lc", 1, 37], ["lc", 6, 27], ["lc", 10, 27], ["lc", 11, 9],
  ["lc", 18, 1], ["lc", 21, 36],
  ["jo", 1, 1], ["jo", 3, 16], ["jo", 8, 12], ["jo", 8, 32],
  ["jo", 10, 10], ["jo", 13, 34], ["jo", 14, 1], ["jo", 14, 6],
  ["jo", 14, 27], ["jo", 15, 5], ["jo", 15, 7], ["jo", 16, 33],
  // Atos
  ["at", 1, 8], ["at", 2, 42], ["at", 4, 12], ["at", 17, 28],
  // Paulinas
  ["rm", 5, 8], ["rm", 8, 1], ["rm", 8, 26], ["rm", 8, 28],
  ["rm", 8, 31], ["rm", 8, 38], ["rm", 10, 17], ["rm", 12, 1],
  ["rm", 12, 2], ["rm", 12, 12], ["rm", 15, 13],
  ["1co", 10, 13], ["1co", 13, 4], ["1co", 13, 7], ["1co", 13, 13],
  ["1co", 15, 58], ["1co", 16, 14],
  ["2co", 1, 3], ["2co", 4, 16], ["2co", 4, 17], ["2co", 5, 7],
  ["2co", 5, 17], ["2co", 9, 8], ["2co", 12, 9],
  ["gl", 2, 20], ["gl", 5, 22], ["gl", 6, 9],
  ["ef", 2, 8], ["ef", 2, 10], ["ef", 3, 20], ["ef", 4, 32],
  ["ef", 6, 10], ["ef", 6, 18],
  ["fp", 1, 6], ["fp", 2, 13], ["fp", 4, 6], ["fp", 4, 7],
  ["fp", 4, 8], ["fp", 4, 13], ["fp", 4, 19],
  ["cl", 3, 2], ["cl", 3, 17], ["cl", 3, 23], ["cl", 4, 2],
  ["1ts", 5, 16], ["1ts", 5, 17], ["1ts", 5, 18],
  ["2ts", 3, 3],
  ["1tm", 4, 12], ["2tm", 1, 7],
  // Hebreus / Gerais / Apocalipse
  ["hb", 4, 12], ["hb", 4, 16], ["hb", 10, 23], ["hb", 11, 1],
  ["hb", 12, 1], ["hb", 12, 2], ["hb", 13, 5], ["hb", 13, 8],
  ["tg", 1, 2], ["tg", 1, 5], ["tg", 1, 12], ["tg", 1, 22],
  ["tg", 4, 7], ["tg", 5, 16],
  ["1pe", 5, 6], ["1pe", 5, 7],
  ["1jo", 1, 9], ["1jo", 3, 1], ["1jo", 4, 4], ["1jo", 4, 7],
  ["1jo", 4, 18], ["1jo", 4, 19], ["1jo", 5, 14],
  ["ap", 3, 20], ["ap", 21, 4], ["ap", 22, 13],
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchVerse(version: string, abbrev: string, ch: number, n: number): Promise<string | null> {
  try {
    const r = await fetch(`${API}/verses/${version}/${encodeURIComponent(abbrev)}/${ch}/${n}`);
    if (!r.ok) return null;
    const data = await r.json();
    return typeof data?.text === "string" ? data.text.trim() : null;
  } catch {
    return null;
  }
}

async function main() {
  // Resume from existing file if present.
  const existing: Record<string, any> = {};
  if (existsSync(OUT)) {
    try {
      const arr = JSON.parse(readFileSync(OUT, "utf8")) as Array<any>;
      for (const e of arr) existing[e.key] = e;
      console.log(`resuming with ${Object.keys(existing).length} cached entries`);
    } catch {}
  }
  const out = Object.values(existing) as Array<any>;
  let i = 0, added = 0;
  for (const [abbrev, ch, n] of REFS) {
    i++;
    const key = `${abbrev}/${ch}/${n}`;
    if (existing[key] && VERSIONS.every((v) => existing[key][v])) continue;
    const name = BOOK_NAMES[abbrev] ?? abbrev;
    const entry: any = existing[key] ?? { key, ref: `${name} ${ch}:${n}` };
    let ok = true;
    for (const v of VERSIONS) {
      if (entry[v]) continue;
      const text = await fetchVerse(v, abbrev, ch, n);
      if (!text || text.startsWith("{")) { ok = false; break; }
      entry[v] = text;
      await sleep(800); // be very gentle with rate limit
    }
    if (ok) {
      if (!existing[key]) out.push(entry);
      existing[key] = entry;
      added++;
      // Write incrementally so a rate-limit interruption doesn't lose progress.
      writeFileSync(OUT, JSON.stringify(out, null, 0));
    } else {
      console.warn(`[skip] ${entry.ref}`);
    }
    if (i % 25 === 0) console.log(`progress: ${i}/${REFS.length} (added ${added})`);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 0));
  console.log(`wrote ${out.length}/${REFS.length} entries → ${OUT}`);
}

main();
