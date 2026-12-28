// Base local: TACO 4ª ed. (NEPA/Unicamp) + 2 preparações do IBGE, valores por 100 g. Fonte e conversão descritas no README.
import data from "../data/taco.json";
import type { Food, FoodSummary } from "./food";
import { norm, split, stem, strip } from "./search";

type Row = {
  id: string;
  name: string;
  carbs: number;
  protein: number;
  fat: number;
  kcal: number;
  source: "TACO" | "IBGE";
};

export const TACO_PREFIX = "taco-";
export const IBGE_PREFIX = "ibge-";

// Preparações que a TACO não tem, da tabela pública do IBGE (POF 2008-2009, Tabela 1, por 100 g).
// O arroz do IBGE é o arroz cozido da TACO com óleo de soja, ou seja, refogado.
const IBGE: Row[] = [
  {
    id: "ibge-6300101",
    name: "Arroz, branco, refogado",
    carbs: 27.78,
    protein: 2.5,
    fat: 1.2,
    kcal: 135.62,
    source: "IBGE",
  },
  {
    id: "ibge-6400501-2",
    name: "Inhame, cozido",
    carbs: 23.4,
    protein: 1.71,
    fat: 0.12,
    kcal: 100,
    source: "IBGE",
  },
];

const rows: Row[] = [
  ...data.map((r) => ({ ...r, id: `${TACO_PREFIX}${r.id}`, source: "TACO" as const })),
  ...IBGE,
];
const index = rows.map((r) => ({ r, key: norm(r.name) }));
const byId = new Map(rows.map((r) => [r.id, r]));

// Palavras acentuadas da TACO indexadas sem acento ("pao" → "pão"), só quando a forma é única
// e a palavra não existe também sem acento.
const accented = new Map<string, Set<string>>();
const plain = new Set<string>();
for (const r of rows) {
  for (const w of split(r.name)) {
    const p = strip(w);
    if (p === w) plain.add(w);
    else accented.set(p, (accented.get(p) ?? new Set()).add(w));
  }
}

/** Quem digita "pao" quer "pão": devolve a forma acentuada da TACO, se houver uma só. */
export function tacoAccent(word: string): string | undefined {
  const forms = accented.get(word);
  return forms?.size === 1 && !plain.has(word) ? [...forms][0] : undefined;
}

const n1 = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

const summary = (r: Row): FoodSummary => ({
  id: r.id,
  name: r.name,
  source: r.source,
  description: `Por 100 g - Calorias: ${Math.round(r.kcal)} kcal | Carboidratos: ${n1(r.carbs)} g | Proteínas: ${n1(r.protein)} g | Gorduras: ${n1(r.fat)} g`,
});

/** Todas as palavras da busca devem aparecer no nome (sem acento, sem caixa). Nomes que começam com a 1ª palavra vêm antes. */
export function searchTaco(q: string, limit = 20): FoodSummary[] {
  const words = norm(q)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem);
  if (!words.length) return [];
  const first = (key: string) => (key.startsWith(words[0]) ? 0 : 1);
  return index
    .filter(({ key }) => words.every((w) => key.includes(w)))
    .sort((a, b) => first(a.key) - first(b.key) || a.key.length - b.key.length)
    .slice(0, limit)
    .map(({ r }) => summary(r));
}

/** Alimento local (TACO ou IBGE) pelo id, ou null. */
export function tacoFood(id: string): Food | null {
  const r = byId.get(id);
  if (!r) return null;
  const per = {
    carbs: r.carbs / 100,
    protein: r.protein / 100,
    fat: r.fat / 100,
    kcal: r.kcal / 100,
  };
  return {
    id,
    name: r.name,
    source: r.source,
    units: [{ id: "g", label: "g", per, defaultQty: 100 }],
    defaultUnit: "g",
  };
}
