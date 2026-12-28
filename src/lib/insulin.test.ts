import { describe, expect, it } from "vitest";
import { finalDose, rawDose } from "./insulin";

describe("rawDose", () => {
  it("divide carboidrato pela relação com 1 casa", () => {
    expect(rawDose(45, 15)).toBe(3);
    expect(rawDose(40, 15)).toBe(2.7); // 2,666…
    expect(rawDose(37.5, 15)).toBe(2.5);
  });

  it("retorna 0 para entradas inválidas", () => {
    expect(rawDose(0, 15)).toBe(0);
    expect(rawDose(-10, 15)).toBe(0);
    expect(rawDose(30, 0)).toBe(0);
    expect(rawDose(30, -5)).toBe(0);
    expect(rawDose(NaN, 15)).toBe(0);
    expect(rawDose(30, NaN)).toBe(0);
  });
});

describe("finalDose", () => {
  it.each([
    [37.5, 15, 3], // 2,5 → 3
    [36, 15, 2], // 2,4 → 2
    [45, 15, 3], // 3,0 → 3
    [44, 15, 3], // 2,93 → 2,9 → 3
    [7.5, 15, 1], // 0,5 → 1
    [6, 15, 0], // 0,4 → 0
    [0, 15, 0],
    [150, 15, 10],
    [22.5, 15, 2], // 1,5 → 2
    [52.5, 15, 4], // 3,5 → 4
    [10, 4, 3], // 2,5 → 3
  ])("%s g / %s → %s UI", (carbs, ratio, expected) => {
    expect(finalDose(carbs, ratio)).toBe(expected);
  });

  it("arredonda para 1 casa antes de decidir", () => {
    expect(finalDose(2.449 * 15, 15)).toBe(2); // 2,449 → 2,4 → 2
    expect(finalDose(2.45 * 15, 15)).toBe(3); // 2,45 → 2,5 → 3
    expect(finalDose(2.44 * 15, 15)).toBe(2); // 2,44 → 2,4 → 2
  });

  it("não sofre com ruído de ponto flutuante", () => {
    // 0,1 + 0,2 = 0,30000000000000004
    expect(rawDose((0.1 + 0.2) * 15, 15)).toBe(0.3);
    // 3 × 12,5 g somados em float
    expect(finalDose(12.5 + 12.5 + 12.5, 15)).toBe(3);
    // 1,15 * 10 = 11,499999999999998 em float, mas deve ser 11,5 décimos → 1,2 → 1
    expect(rawDose(1.15 * 15, 15)).toBe(1.2);
    expect(finalDose(1.15 * 15, 15)).toBe(1);
  });
});
