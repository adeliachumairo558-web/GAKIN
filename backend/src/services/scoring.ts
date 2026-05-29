// ═══════════════════════════════════════════════════════════════
//  SCORING SERVICE (Backend)
//  Mirror of frontend ScoringService logic
//  Runs on server for data integrity
// ═══════════════════════════════════════════════════════════════

// ── GRIT ──────────────────────────────────────────────────────
const GRIT_UF = new Set([2, 3, 5, 7, 8, 11]);
const GRIT_QUESTION_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function calcGritScore(grit: Record<number, number>): number {
  return GRIT_QUESTION_IDS.reduce((sum, id) => {
    const v = grit[id] || 0;
    return sum + (GRIT_UF.has(id) ? 6 - v : v);
  }, 0);
}

export function getGritCategory(score: number): string {
  if (score > 44) return "Tinggi";
  if (score >= 28) return "Sedang";
  return "Rendah";
}

// ── KWU ───────────────────────────────────────────────────────
export function calcKwuScore(kwu: Record<number, number>): number {
  return Object.values(kwu).reduce((sum, v) => sum + v, 0);
}

export function getKwuCategory(score: number): string {
  if (score > 45) return "Tinggi";
  if (score > 37.5) return "Sedang";
  if (score > 30) return "Dasar";
  return "Rendah";
}

// ── TIPI ──────────────────────────────────────────────────────
export type TIPIAspect =
  | "extraversion"
  | "agreeableness"
  | "conscientiousness"
  | "neuroticism"
  | "openness";

export function calcTIPIAspects(
  tipi: Record<number, number>
): Record<TIPIAspect, number> {
  const s = (id: number) => tipi[id] || 0;
  const r = (id: number) => 8 - (tipi[id] || 0);
  return {
    extraversion: (s(1) + r(6)) / 2,
    agreeableness: (s(2) + r(7)) / 2,
    conscientiousness: (s(3) + r(8)) / 2,
    neuroticism: (s(4) + r(9)) / 2,
    openness: (s(5) + r(10)) / 2,
  };
}

export function getTIPICategoryLabel(score: number): string {
  if (score <= 2.5) return "Sangat Rendah";
  if (score <= 3.5) return "Rendah";
  if (score <= 4.5) return "Sedang";
  if (score <= 5.5) return "Tinggi";
  return "Sangat Tinggi";
}

// ── Cluster Determination ────────────────────────────────────
export function determineKluster(
  gritLabel: string,
  kwuLabel: string,
  tipiCats: Record<TIPIAspect, string>
): number {
  const n = tipiCats.neuroticism;
  const isNeuroticLow = n === "Rendah" || n === "Sangat Rendah";
  const isNeuroticHigh =
    n === "Sedang" || n === "Tinggi" || n === "Sangat Tinggi";

  const isGritHighOrMid = gritLabel === "Tinggi" || gritLabel === "Sedang";
  const isKwuHighOrMid = kwuLabel === "Tinggi" || kwuLabel === "Sedang";
  const isGritLow = gritLabel === "Rendah";
  const isKwuLowOrBase = kwuLabel === "Rendah" || kwuLabel === "Dasar";

  const isTipiHigh = (val: string) =>
    val === "Tinggi" || val === "Sangat Tinggi";
  const isOtherTipiHigh =
    isTipiHigh(tipiCats.extraversion) &&
    isTipiHigh(tipiCats.agreeableness) &&
    isTipiHigh(tipiCats.conscientiousness) &&
    isTipiHigh(tipiCats.openness);

  if (isNeuroticHigh) return 1;
  if (isNeuroticLow && isGritHighOrMid && isKwuHighOrMid && isOtherTipiHigh)
    return 4;
  if (isNeuroticLow && isGritHighOrMid && isKwuHighOrMid && !isOtherTipiHigh)
    return 3;
  if (isNeuroticLow && (isGritLow || isKwuLowOrBase)) return 2;

  return 1;
}

// ── Full Score Calculation ────────────────────────────────────
export interface FullScoreResult {
  gritScore: number;
  gritCategory: string;
  kwuScore: number;
  kwuCategory: string;
  tipiAspects: Record<TIPIAspect, number>;
  tipiCategories: Record<TIPIAspect, string>;
  kluster: number;
}

export function calcFullScore(data: {
  grit: Record<number, number>;
  kwu: Record<number, number>;
  tipi: Record<number, number>;
}): FullScoreResult {
  const gritScore = calcGritScore(data.grit);
  const gritCategory = getGritCategory(gritScore);
  const kwuScore = calcKwuScore(data.kwu);
  const kwuCategory = getKwuCategory(kwuScore);
  const tipiAspects = calcTIPIAspects(data.tipi);
  const tipiCategories = (
    Object.keys(tipiAspects) as TIPIAspect[]
  ).reduce(
    (acc, a) => {
      acc[a] = getTIPICategoryLabel(tipiAspects[a]);
      return acc;
    },
    {} as Record<TIPIAspect, string>
  );
  const kluster = determineKluster(gritCategory, kwuCategory, tipiCategories);
  return {
    gritScore,
    gritCategory,
    kwuScore,
    kwuCategory,
    tipiAspects,
    tipiCategories,
    kluster,
  };
}
