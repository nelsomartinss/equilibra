export const DEFAULT_RATIO = 15; // 1 UI para cada 15 g de carboidrato

/** Dose bruta em décimos de UI (inteiro), já sem ruído de ponto flutuante. */
function tenths(totalCarbs: number, ratio: number): number {
  if (!(totalCarbs > 0) || !(ratio > 0)) return 0;
  // toPrecision(12) remove ruído binário (ex.: 24.499999999999996 → 24.5) antes de arredondar.
  return Math.round(Number(((totalCarbs / ratio) * 10).toPrecision(12)));
}

/** Dose bruta com 1 casa decimal. */
export const rawDose = (totalCarbs: number, ratio: number) => tenths(totalCarbs, ratio) / 10;

/** Dose final em UI: decimal >= 0,5 arredonda para cima; <= 0,4 para baixo (decidido após arredondar para 1 casa). */
export const finalDose = (totalCarbs: number, ratio: number) =>
  Math.floor((tenths(totalCarbs, ratio) + 5) / 10);
