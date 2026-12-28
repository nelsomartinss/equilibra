import "server-only";
// Tradução pt↔en sem custo: dicionário local primeiro, Gemini (plano gratuito) para o resto.
// Sem GEMINI_API_KEY ou com a cota esgotada, devolve null e o app segue com os nomes em inglês.
import { norm, stem } from "./search";

const API = "https://generativelanguage.googleapis.com/v1beta/interactions";

const PROMPTS = {
  en: "Translate each Brazilian Portuguese food search term into the short English term a US food database (FatSecret) would use. Keep brand names unchanged.",
  pt: "Translate each food name or serving description from English into Brazilian Portuguese, as written on Brazilian food labels. Keep brand names, numbers and units (g, ml, oz, kcal) unchanged. If a text is already in Portuguese, return it unchanged.",
};

// Termos de uma palavra mais buscados: traduzidos aqui, sem gastar cota.
const GLOSSARY: Record<string, string> = {
  abacate: "avocado",
  abacaxi: "pineapple",
  abobora: "pumpkin",
  abobrinha: "zucchini",
  acai: "acai",
  acucar: "sugar",
  agua: "water",
  alface: "lettuce",
  alho: "garlic",
  ameixa: "plum",
  amendoim: "peanut",
  arroz: "rice",
  atum: "tuna",
  aveia: "oats",
  azeite: "olive oil",
  bacon: "bacon",
  banana: "banana",
  batata: "potato",
  bife: "steak",
  biscoito: "cookie",
  bolacha: "cracker",
  bolo: "cake",
  brocolis: "broccoli",
  cafe: "coffee",
  camarao: "shrimp",
  carne: "beef",
  castanha: "nut",
  cebola: "onion",
  cenoura: "carrot",
  cereja: "cherry",
  cerveja: "beer",
  chocolate: "chocolate",
  coco: "coconut",
  couve: "kale",
  cuscuz: "couscous",
  ervilha: "peas",
  espaguete: "spaghetti",
  espinafre: "spinach",
  farinha: "flour",
  feijao: "beans",
  figado: "liver",
  frango: "chicken",
  goiaba: "guava",
  granola: "granola",
  hamburguer: "hamburger",
  iogurte: "yogurt",
  kiwi: "kiwi",
  laranja: "orange",
  leite: "milk",
  lentilha: "lentils",
  limao: "lemon",
  linguica: "sausage",
  macarrao: "pasta",
  maca: "apple",
  mamao: "papaya",
  mandioca: "cassava",
  manga: "mango",
  manteiga: "butter",
  margarina: "margarine",
  maracuja: "passion fruit",
  mel: "honey",
  melancia: "watermelon",
  melao: "melon",
  milho: "corn",
  morango: "strawberry",
  mostarda: "mustard",
  nozes: "walnuts",
  ovo: "egg",
  pao: "bread",
  pepino: "cucumber",
  pera: "pear",
  peixe: "fish",
  pessego: "peach",
  picanha: "picanha",
  pipoca: "popcorn",
  pizza: "pizza",
  porco: "pork",
  presunto: "ham",
  queijo: "cheese",
  quinoa: "quinoa",
  refrigerante: "soda",
  repolho: "cabbage",
  requeijao: "cream cheese",
  salada: "salad",
  salmao: "salmon",
  salsicha: "hot dog",
  sorvete: "ice cream",
  suco: "juice",
  tapioca: "tapioca",
  tomate: "tomato",
  torrada: "toast",
  uva: "grapes",
  vinho: "wine",
};

const cache = new Map<string, string>();
let pausedUntil = 0; // após 429, espera antes de chamar de novo

async function gemini(to: "en" | "pt", texts: string[]): Promise<string[] | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key || Date.now() < pausedUntil) return null;
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json",
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        input: `${PROMPTS[to]} Return the translations in the same order.\n\n${JSON.stringify(texts)}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: { translations: { type: "array", items: { type: "string" } } },
            required: ["translations"],
          },
        },
      }),
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (res.status === 429) {
      pausedUntil = Date.now() + 60_000;
      return null;
    }
    if (!res.ok) {
      console.error("Gemini", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    const text: unknown = data.output_text ?? data.steps?.at(-1)?.content?.[0]?.text;
    const out = typeof text === "string" ? JSON.parse(text).translations : null;
    return Array.isArray(out) &&
      out.length === texts.length &&
      out.every((s) => typeof s === "string")
      ? out
      : null;
  } catch (e) {
    console.error("Gemini", e);
    return null;
  }
}

/** Traduz em lote, com cache. Devolve null se o serviço não estiver disponível. */
export async function translate(texts: string[], to: "en" | "pt"): Promise<string[] | null> {
  const k = (t: string) => `${to}:${t}`;
  const todo = [...new Set(texts.filter((t) => !cache.has(k(t))))];
  if (todo.length) {
    const out = await gemini(to, todo);
    if (!out) return null;
    if (cache.size > 5000) cache.clear(); // shortcut: cache por instância, sem LRU; trocar por KV se crescer
    out.forEach((t, i) => cache.set(k(todo[i]), t.trim() || todo[i]));
  }
  return texts.map((t) => cache.get(k(t))!);
}

const STOP = new Set([
  "de",
  "do",
  "da",
  "dos",
  "das",
  "com",
  "sem",
  "e",
  "em",
  "no",
  "na",
  "a",
  "o",
]);

/** Busca em português → termo em inglês. Uma palavra conhecida não gasta cota; frases ("doce de leite") vão à IA. */
export async function toEnglishQuery(q: string): Promise<string> {
  const words = norm(q)
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w));
  const known = words.map((w) => GLOSSARY[w] ?? GLOSSARY[stem(w)]);
  if (words.length === 1 && known[0]) return known[0];
  const [en] = (await translate([q], "en")) ?? [];
  return en || words.map((w, i) => known[i] ?? w).join(" ") || q;
}
