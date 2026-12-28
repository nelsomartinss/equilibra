import { describe, expect, it } from "vitest";
import { itemMacros } from "./food";
import { searchTaco, tacoAccent, tacoFood } from "./taco";

describe("searchTaco", () => {
  it("ignora acentos e maiúsculas e exige todas as palavras", () => {
    const names = searchTaco("FEIJAO carioca cozido").map((f) => f.name);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => /feijão/i.test(n) && /carioca/i.test(n) && /cozido/i.test(n))).toBe(
      true,
    );
  });

  it("prioriza nomes que começam com a palavra buscada", () => {
    expect(searchTaco("arroz")[0].name.startsWith("Arroz")).toBe(true);
  });

  it("aceita plural simples", () => {
    expect(searchTaco("ovos").some((f) => f.name.startsWith("Ovo"))).toBe(true);
  });

  it("retorna vazio para termo inexistente ou sem letras", () => {
    expect(searchTaco("xyzwq")).toEqual([]);
    expect(searchTaco("--")).toEqual([]);
  });

  it("marca a origem e limita a quantidade", () => {
    const r = searchTaco("a", 5);
    expect(r).toHaveLength(5);
    expect(r.every((f) => f.source === "TACO" && f.id.startsWith("taco-"))).toBe(true);
  });
});

describe("tacoAccent", () => {
  it("recupera o acento de termos da TACO digitados sem acento", () => {
    expect(tacoAccent("pao")).toBe("pão");
    expect(tacoAccent("feijao")).toBe("feijão");
    expect(tacoAccent("arroz")).toBeUndefined(); // já sem acento
    expect(tacoAccent("xyz")).toBeUndefined();
  });
});

describe("tacoFood", () => {
  it("converte valores por 100 g em gramas (Arroz integral cozido: 25,8 g carbo/100 g)", () => {
    const food = tacoFood("taco-1")!;
    expect(food.name).toBe("Arroz, integral, cozido");
    expect(food.defaultUnit).toBe("g");
    const m = itemMacros({ key: "k", food, unitId: "g", qty: 150 });
    expect(m.carbs).toBeCloseTo(38.7);
    expect(m.kcal).toBeCloseTo(186);
  });

  it("retorna null para id desconhecido", () => {
    expect(tacoFood("taco-99999")).toBeNull();
  });
});

describe("base local IBGE", () => {
  it("acha e carrega arroz refogado e inhame cozido, sem expirar", async () => {
    const { isStale } = await import("./food");
    expect(searchTaco("arroz refogado").map((f) => f.id)).toContain("ibge-6300101");
    expect(searchTaco("inhame")).toContainEqual(
      expect.objectContaining({ id: "ibge-6400501-2", source: "IBGE" }),
    );
    const food = tacoFood("ibge-6400501-2")!;
    expect(food.source).toBe("IBGE");
    expect(food.units[0].per.carbs * 100).toBeCloseTo(23.4);
    expect(isStale({ key: "k", food, unitId: "g", qty: 100 }, Date.now() + 1e10)).toBe(false);
  });
});
