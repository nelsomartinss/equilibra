// Tipos e regras de porção compartilhados entre servidor e cliente (sem dependências).

export type Macros = {
  carbs: number;
  protein: number;
  fat: number;
  kcal: number;
};

/** Uma unidade de medida; `per` = macros para 1 unidade (1 g, 1 xícara, 1 fatia...). */
export type Unit = {
  id: string;
  label: string;
  per: Macros;
  defaultQty: number;
};

export type Source = "TACO" | "IBGE" | "FatSecret";

export type Food = {
  id: string;
  name: string;
  originalName?: string; // nome em inglês do FatSecret, quando traduzido
  brand?: string;
  source?: Source; // opcional: pratos salvos antes da TACO não têm
  units: Unit[];
  defaultUnit: string;
  fetchedAt?: number; // quando os dados foram buscados (ms); controla a validade do FatSecret
};

export type FoodSummary = {
  id: string;
  name: string;
  originalName?: string;
  brand?: string;
  source: Source;
  description: string;
};

export type PlateItem = {
  key: string;
  food: Food;
  unitId: string;
  qty: number;
};

export const ZERO: Macros = { carbs: 0, protein: 0, fat: 0, kcal: 0 };

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

const scale = (m: Macros, k: number): Macros => ({
  carbs: m.carbs * k,
  protein: m.protein * k,
  fat: m.fat * k,
  kcal: m.kcal * k,
});

export const addMacros = (a: Macros, b: Macros): Macros => ({
  carbs: a.carbs + b.carbs,
  protein: a.protein + b.protein,
  fat: a.fat + b.fat,
  kcal: a.kcal + b.kcal,
});

export function itemMacros(item: PlateItem): Macros {
  const unit = item.food.units.find((u) => u.id === item.unitId) ?? item.food.units[0];
  return unit && item.qty > 0 ? scale(unit.per, item.qty) : ZERO;
}

export const plateTotals = (items: PlateItem[]) => items.map(itemMacros).reduce(addMacros, ZERO);

/** Termos do FatSecret (1.5): dados nutricionais não podem ficar guardados mais de 24 h sem nova busca. A TACO não expira. */
export const FATSECRET_TTL = 24 * 60 * 60 * 1000;

export const isStale = (item: PlateItem, now: number) =>
  (item.food.source ?? "FatSecret") === "FatSecret" &&
  now - (item.food.fetchedAt ?? 0) >= FATSECRET_TTL;

/** Troca os dados do alimento pelos recém-buscados, mantendo unidade e quantidade se a unidade ainda existir. */
export function refreshItem(item: PlateItem, fresh: Food, now: number): PlateItem {
  const food = { ...fresh, fetchedAt: now };
  if (food.units.some((u) => u.id === item.unitId)) return { ...item, food };
  const unit = food.units.find((u) => u.id === food.defaultUnit) ?? food.units[0];
  return { ...item, food, unitId: unit.id, qty: unit.defaultQty };
}

// FatSecret devolve objeto único em vez de array quando há só 1 item.
export const asArray = <T>(v: T | T[] | undefined): T[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v];

type RawServing = Record<string, string | undefined>;
type RawFood = {
  food_id: string;
  food_name: string;
  brand_name?: string;
  servings?: { serving?: RawServing | RawServing[] };
};

// shortcut: dicionário só com as medidas mais comuns; com plano Premier (region=BR) a API já responde em pt.
const PT: Record<string, string> = {
  serving: "porção",
  portion: "porção",
  cup: "xícara",
  slice: "fatia",
  tbsp: "colher de sopa",
  tsp: "colher de chá",
  piece: "pedaço",
  unit: "unidade",
  item: "unidade",
  small: "unidade pequena",
  medium: "unidade média",
  large: "unidade grande",
  can: "lata",
  bottle: "garrafa",
  package: "pacote",
  bar: "barra",
};
// Traduz a 1ª palavra ("cup, cooked" → "xícara, cooked").
const translate = (name: string) => name.replace(/^\p{L}+/u, (w) => PT[w.toLowerCase()] ?? w);

const DESC: Record<string, string> = {
  Per: "Por",
  Calories: "Calorias",
  Fat: "Gorduras",
  Carbs: "Carboidratos",
  Protein: "Proteínas",
  serving: "porção",
};
/** "Per 100g - Calories: 130kcal | Fat: 0.28g" → "Por 100g - Calorias: 130kcal | Gorduras: 0.28g" */
export const translateDescription = (d: string) =>
  d.replace(/\b(Per|Calories|Fat|Carbs|Protein|serving)\b/g, (m) => DESC[m]);

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

/** Converte a resposta de food.get do FatSecret em unidades com macros por 1 unidade. */
export function normalizeFood(raw: RawFood): Food {
  const servings = asArray(raw.servings?.serving);
  const units = new Map<string, Unit>();
  const macros = (s: RawServing): Macros => ({
    carbs: num(s.carbohydrate),
    protein: num(s.protein),
    fat: num(s.fat),
    kcal: num(s.calories),
  });

  // Unidade métrica (g/ml) primeiro, derivada da porção padrão: permite pesar o alimento.
  const def = servings.find((s) => s.is_default === "1") ?? servings[0];
  const metric = [def, ...servings].find(
    (s) => s && num(s.metric_serving_amount) > 0 && s.metric_serving_unit,
  );
  if (metric) {
    const unit = metric.metric_serving_unit!;
    units.set(unit, {
      id: unit,
      label: unit,
      per: scale(macros(metric), 1 / num(metric.metric_serving_amount)),
      defaultQty: 100,
    });
  }

  const labelOf = (s: RawServing) => {
    const name = translate((s.measurement_description || s.serving_description || "porção").trim());
    const perUnitMetric = num(s.metric_serving_amount) / (num(s.number_of_units) || 1);
    // Não repete os gramas se a descrição já traz (ex.: "serving (105g)").
    const hasMetric = /\d\s*(g|ml)\b/i.test(name);
    return name !== s.metric_serving_unit && perUnitMetric > 0 && !hasMetric
      ? `${name} (${fmt(perUnitMetric)} ${s.metric_serving_unit})`
      : name;
  };
  for (const s of servings) {
    const n = num(s.number_of_units) || 1;
    const label = labelOf(s);
    if (!units.has(label))
      units.set(label, {
        id: label,
        label,
        per: scale(macros(s), 1 / n),
        defaultQty: n,
      });
  }

  const list = [...units.values()];
  const defaultUnit = def && units.has(labelOf(def)) ? labelOf(def) : (list[0]?.id ?? "");
  return {
    id: String(raw.food_id),
    name: raw.food_name,
    brand: raw.brand_name || undefined,
    source: "FatSecret",
    units: list,
    defaultUnit,
  };
}
