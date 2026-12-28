import { describe, expect, it } from "vitest";
import { matchesWords, queryWords } from "./search";

// Casos reais de "correção" do FatSecret observados na busca.
const m = (q: string, text: string) => matchesWords(text, queryWords(q));

describe("matchesWords", () => {
  it("descarta correções ortográficas do FatSecret", () => {
    expect(m("pão", "Kung Pao Beef")).toBe(false);
    expect(m("pão", "Pro Blue Bell")).toBe(false);
    expect(m("feijão", "Feijoa")).toBe(false);
    expect(m("maçã", "Maca Fresh Thyme")).toBe(false);
    expect(m("leite", "Lite Beer")).toBe(false);
    expect(m("pao frances", "Kung Pao Pork")).toBe(false);
    expect(m("big mac", "Guinea Pig")).toBe(false);
  });

  it("mantém resultados que contêm todas as palavras", () => {
    expect(m("pão", "Pão de Queijo Forno de Minas")).toBe(true);
    expect(m("açaí", "Açaí Bowl Costco")).toBe(true);
    expect(m("leite", "Bono Doce De Leite Nestle")).toBe(true);
    expect(m("arroz", "Arroz Con Pollo Goya")).toBe(true);
    expect(m("white rice", "Instant White Rice Minute")).toBe(true);
    expect(m("coca cola", "Diet Coke Coca-Cola")).toBe(true); // marca conta
  });

  it("casa por início de palavra, plural e sem acento", () => {
    expect(m("big mac", "Big Macmeal McDonald's")).toBe(true);
    expect(m("banana", "Bananas Dole")).toBe(true);
    expect(m("bananas", "Banana Chiquita")).toBe(true);
    expect(m("pao", "Pão Integral Bauducco")).toBe(true); // sem acento ignora acento
    expect(m("rice", "Licorice")).toBe(false); // não casa no meio da palavra
  });
});
