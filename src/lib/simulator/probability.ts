function clampProbability(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(1, Math.max(0, value));
}

/**
 * Combinaciones sin reemplazo C(n, k).
 *
 * Se calcula de forma multiplicativa para mantener la
 * precisión con mazos de 20 a 60 cartas sin desbordar.
 */
export function combinations(
  n: number,
  k: number
): number {
  const total = Math.trunc(n);

  const choose = Math.trunc(k);

  if (
    total < 0 ||
    choose < 0 ||
    choose > total
  ) {
    return 0;
  }

  const limit = Math.min(choose, total - choose);

  let result = 1;

  for (let index = 1; index <= limit; index += 1) {
    result =
      (result * (total - limit + index)) / index;
  }

  return result;
}

/**
 * Distribución hipergeométrica exacta.
 *
 * Devuelve la probabilidad de robar exactamente `successes`
 * cartas de un grupo de `groupSize` dentro de una población
 * de `populationSize` al robar `draws` cartas sin reemplazo.
 */
export function hypergeometric(
  populationSize: number,
  groupSize: number,
  draws: number,
  successes: number
): number {
  const population = Math.max(
    0,
    Math.trunc(populationSize)
  );

  const group = Math.min(
    population,
    Math.max(0, Math.trunc(groupSize))
  );

  const sample = Math.min(
    population,
    Math.max(0, Math.trunc(draws))
  );

  const hits = Math.max(
    0,
    Math.trunc(successes)
  );

  if (hits > group || sample - hits > population - group) {
    return 0;
  }

  const denominator = combinations(
    population,
    sample
  );

  if (denominator <= 0) {
    return 0;
  }

  return clampProbability(
    (combinations(group, hits) *
      combinations(
        population - group,
        sample - hits
      )) /
      denominator
  );
}

/**
 * P(robar al menos 1 carta del grupo).
 */
export function probabilityAtLeastOne(
  populationSize: number,
  groupSize: number,
  draws: number
): number {
  const population = Math.max(
    0,
    Math.trunc(populationSize)
  );

  const group = Math.min(
    population,
    Math.max(0, Math.trunc(groupSize))
  );

  const sample = Math.min(
    population,
    Math.max(0, Math.trunc(draws))
  );

  if (sample <= 0 || group <= 0) {
    return 0;
  }

  if (group >= population || sample >= population) {
    return 1;
  }

  return clampProbability(
    1 -
      combinations(population - group, sample) /
        combinations(population, sample)
  );
}

/**
 * P(no robar ninguna carta del grupo).
 */
export function probabilityNone(
  populationSize: number,
  groupSize: number,
  draws: number
): number {
  const population = Math.max(
    0,
    Math.trunc(populationSize)
  );

  const group = Math.min(
    population,
    Math.max(0, Math.trunc(groupSize))
  );

  const sample = Math.min(
    population,
    Math.max(0, Math.trunc(draws))
  );

  if (sample <= 0 || group <= 0) {
    return 1;
  }

  if (group >= population) {
    return 0;
  }

  return clampProbability(
    combinations(population - group, sample) /
      combinations(population, sample)
  );
}

export interface OpeningOddsInput {
  deckSize: number;

  starters: number;

  bricks: number;

  handSize: number;
}

export interface OpeningOdds {
  /** P(al menos 1 Starter). */
  starterAtLeastOne: number;

  /** P(mano limpia: ningún Brick). */
  noBricks: number;

  /** P(al menos 1 Brick). */
  atLeastOneBrick: number;
}

export function getOpeningOdds({
  deckSize,
  starters,
  bricks,
  handSize,
}: OpeningOddsInput): OpeningOdds {
  const noBricks = probabilityNone(
    deckSize,
    bricks,
    handSize
  );

  return {
    starterAtLeastOne: probabilityAtLeastOne(
      deckSize,
      starters,
      handSize
    ),

    noBricks,

    atLeastOneBrick: clampProbability(1 - noBricks),
  };
}

/**
 * Porcentaje con un decimal, el formato usado por DLM
 * ("82.4%"). No redondea los extremos de forma engañosa:
 * 0.0004 se mantiene como 0.0%.
 */
export function formatProbability(
  value: number
): string {
  return `${(clampProbability(value) * 100).toFixed(1)}%`;
}
