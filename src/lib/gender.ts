// Heurística simples para inferir gênero a partir do primeiro nome (pt-BR).
// Retorna "f" (feminino) ou "m" (masculino). Default: "f".

const MALE_EXCEPTIONS = new Set([
  "joshua", "josue", "josué", "elias", "tobias", "zacarias", "matias",
  "isaias", "isaías", "jeremias", "aquila", "ezequias", "ananias",
  "jonas", "barnabe", "barnabé", "andre", "andré", "felipe", "filipe",
  "jose", "josé", "abraao", "abraão", "ezra", "ester", // ester é feminino, fica fora
  "noe", "noé", "moises", "moisés", "asafe", "enoque",
]);
// remove ester acidentalmente
MALE_EXCEPTIONS.delete("ester");

const FEMALE_EXCEPTIONS = new Set([
  "miriam", "miriã", "rute", "ruth", "ester", "esther", "raquel", "isabel",
  "abigail", "abigaill", "eliete", "edite", "judite", "carmen", "carmem",
  "sol", "mel", "iris", "íris", "consuelo", "rosario", "rosário",
  "beatriz", "ines", "inês", "agnes", "lourdes", "mercedes",
]);

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function detectGender(fullName?: string | null): "f" | "m" {
  if (!fullName) return "f";
  const first = normalize(fullName).split(/\s+/)[0];
  if (!first) return "f";

  if (FEMALE_EXCEPTIONS.has(first)) return "f";
  if (MALE_EXCEPTIONS.has(first)) return "m";

  const last = first.slice(-1);
  // Terminações tipicamente femininas
  if (last === "a") return "f";
  // Terminações tipicamente masculinas
  if (last === "o" || last === "u") return "m";
  // Consoantes mais comuns em masculinos pt-BR
  if (["l", "r", "n", "s", "m", "z", "x", "k"].includes(last)) return "m";
  // Vogais e/i — ambíguo, default feminino
  return "f";
}
