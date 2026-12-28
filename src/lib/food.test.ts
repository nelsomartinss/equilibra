import { describe, expect, it } from "vitest";
import {
  FATSECRET_TTL,
  isStale,
  itemMacros,
  normalizeFood,
  plateTotals,
  refreshItem,
  translateDescription,
  type Food,
  type PlateItem,
} from "./food";

const raw = {
  food_id: "33691",
  food_name: "Arroz Branco",
  servings: {
    serving: [
      {
        serving_id: "1",
        measurement_description: "cup",
        number_of_units: "1.000",
        metric_serving_amount: "158.000",
        metric_serving_unit: "g",
        carbohydrate: "44.51",
        protein: "4.25",
        fat: "0.44",
        calories: "205",
        is_default: "1",
      },
      {
        serving_id: "2",
        measurement_description: "g",
        number_of_units: "100.000",
        metric_serving_amount: "100.000",
        metric_serving_unit: "g",
        carbohydrate: "28.17",
        protein: "2.69",
        fat: "0.28",
        calories: "130",
      },
    ],
  },
};

describe("normalizeFood", () => {
  const food = normalizeFood(raw);

  it("cria unidade g e as porções, sem duplicar g", () => {
    expect(food.units.map((u) => u.label)).toEqual(["g", "xícara (158 g)"]);
    expect(food.defaultUnit).toBe("xícara (158 g)");
  });

  it("calcula macros por unidade e escala pela quantidade", () => {
    const item = (unitId: string, qty: number): PlateItem => ({
      key: "k",
      food,
      unitId,
      qty,
    });
    expect(itemMacros(item("xícara (158 g)", 2)).carbs).toBeCloseTo(89.02);
    expect(itemMacros(item("g", 158)).carbs).toBeCloseTo(44.51); // derivado da porção padrão
    expect(itemMacros(item("g", 0)).carbs).toBe(0);
    expect(plateTotals([item("xícara (158 g)", 1), item("g", 158)]).kcal).toBeCloseTo(410);
  });

  it("aceita serving único (objeto) e campos ausentes", () => {
    const f = normalizeFood({
      food_id: "1",
      food_name: "X",
      servings: {
        serving: { serving_description: "1 unidade", carbohydrate: "10" },
      },
    });
    expect(f.units).toHaveLength(1);
    expect(f.units[0].per).toEqual({ carbs: 10, protein: 0, fat: 0, kcal: 0 });
    expect(normalizeFood({ food_id: "2", food_name: "Y" }).units).toEqual([]);
  });

  it("traduz a 1ª palavra e não repete gramas já presentes", () => {
    const s = (d: string, g: string) => ({
      measurement_description: d,
      number_of_units: "1",
      metric_serving_amount: g,
      metric_serving_unit: "g",
    });
    const f = normalizeFood({
      food_id: "3",
      food_name: "Z",
      servings: { serving: [s("cup, cooked", "158"), s("serving (105g)", "105")] },
    });
    expect(f.units.map((u) => u.label)).toEqual(["g", "xícara, cooked (158 g)", "porção (105g)"]);
  });
});

it("traduz a descrição da busca", () => {
  expect(
    translateDescription(
      "Per 100g - Calories: 130kcal | Fat: 0.28g | Carbs: 28.17g | Protein: 2.69g",
    ),
  ).toBe(
    "Por 100g - Calorias: 130kcal | Gorduras: 0.28g | Carboidratos: 28.17g | Proteínas: 2.69g",
  );
});

describe("validade dos dados do FatSecret", () => {
  const unit = (id: string, carbs: number) => ({
    id,
    label: id,
    per: { carbs, protein: 0, fat: 0, kcal: 0 },
    defaultQty: 100,
  });
  const food = (extra: Partial<Food>): Food => ({
    id: "1",
    name: "X",
    units: [unit("g", 0.1), unit("xícara", 40)],
    defaultUnit: "xícara",
    ...extra,
  });
  const item = (f: Food): PlateItem => ({ key: "k", food: f, unitId: "g", qty: 150 });
  const now = 10 * FATSECRET_TTL;

  it("expira itens do FatSecret após 24 h e nunca os da TACO", () => {
    expect(
      isStale(item(food({ source: "FatSecret", fetchedAt: now - FATSECRET_TTL + 1 })), now),
    ).toBe(false);
    expect(isStale(item(food({ source: "FatSecret", fetchedAt: now - FATSECRET_TTL })), now)).toBe(
      true,
    );
    expect(isStale(item(food({})), now)).toBe(true); // prato antigo, sem source/fetchedAt
    expect(isStale(item(food({ source: "TACO" })), now)).toBe(false);
  });

  it("atualiza os dados mantendo unidade e quantidade", () => {
    const r = refreshItem(
      item(food({ fetchedAt: 0 })),
      food({ units: [unit("g", 0.2)], defaultUnit: "g" }),
      now,
    );
    expect(r).toMatchObject({ unitId: "g", qty: 150, food: { fetchedAt: now } });
    expect(itemMacros(r).carbs).toBeCloseTo(30);
  });

  it("volta para a unidade padrão se a unidade sumiu", () => {
    const r = refreshItem(
      item(food({})),
      food({ units: [unit("xícara", 40)], defaultUnit: "xícara" }),
      now,
    );
    expect(r).toMatchObject({ unitId: "xícara", qty: 100 });
  });
});
