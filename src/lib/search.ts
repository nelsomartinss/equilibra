export const strip = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "");

/** Minúsculas e sem acento. */
export const norm = (s: string) => strip(s).toLowerCase();

// shortcut: plural ingênuo (tira "s" final: ovos → ovo); "pães" não vira "pão". Trocar por busca fuzzy se fizer falta.
export const stem = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

export const split = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFC")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

export const queryWords = (q: string) => split(q).map(stem);

/**
 * Toda palavra da busca precisa iniciar alguma palavra do texto.
 * Palavra digitada sem acento ignora acentos do texto; com acento, exige o acento
 * (o FatSecret corrige "pão" para "Kung Pao" e "feijão" para "Feijoa").
 */
export function matchesWords(text: string, words: string[]) {
  const raw = split(text);
  const plain = raw.map(strip);
  return words.every((w) => (w === strip(w) ? plain : raw).some((t) => t.startsWith(w)));
}
