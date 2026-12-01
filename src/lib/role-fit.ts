import dataset from "@/lib/dataset-profiles.json";

export type DatasetSampleRef = {
  id: string;
  title: string;
  words: number;
};

export type RoleProfile = {
  samples: number;
  avgWords: number;
  medianWords: number;
  p25Words: number;
  p75Words: number;
  metricsRate: number;
  sectionRates: Record<string, number>;
  requiredSkills: string[];
  tfidfKeywords: { term: string; weight: number }[];
  scorePoints: { coverage: number; score: number; samples: number }[];
  sampleResumes?: DatasetSampleRef[];
};

const profiles = dataset.profiles as Record<string, RoleProfile>;

export const datasetMetadata = {
  source: dataset.source,
  datasetRows: dataset.datasetRows,
  categoryCount: dataset.categoryCount,
};

export const datasetRoleCategories = Object.keys(profiles);

const ACRONYM_PARTS = new Set(["BPO", "HR", "IT"]);

export function formatRoleCategory(category: string): string {
  if (category === "AUTO") return "Auto-detect best role";
  return category
    .split("-")
    .map((part) =>
      ACRONYM_PARTS.has(part.toUpperCase())
        ? part.toUpperCase()
        : `${part[0]}${part.slice(1).toLowerCase()}`,
    )
    .join(" ");
}

export function getRoleProfile(category: string): RoleProfile | null {
  return profiles[category] ?? null;
}

function normalizeSkill(skill: string): string {
  return skill
    .toLowerCase()
    .replace(/[^a-z0-9+#./-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsTerm(normalizedText: string, paddedText: string, rawTerm: string): boolean {
  const norm = normalizeSkill(rawTerm);
  if (!norm) return false;
  if (norm.includes("+") || norm.includes("#") || norm.includes("/")) {
    return paddedText.includes(` ${norm} `) || normalizedText.includes(norm);
  }
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(norm)}(?:$|[^a-z0-9])`, "i");
  return pattern.test(normalizedText);
}

function scoreAtCoverage(profile: RoleProfile, coverage: number): number {
  const points = profile.scorePoints;
  if (points.length === 0) return Math.round(35 + coverage * 55);
  if (coverage <= points[0].coverage) {
    const ratio = points[0].coverage > 0 ? coverage / points[0].coverage : 1;
    return Math.max(28, points[0].score * (0.7 + 0.3 * ratio));
  }
  if (coverage >= points[points.length - 1].coverage) {
    const last = points[points.length - 1];
    const extra = Math.min(1, (coverage - last.coverage) / Math.max(0.15, 1 - last.coverage));
    return Math.min(96, last.score + extra * (94 - last.score));
  }

  const upperIndex = points.findIndex((point) => point.coverage >= coverage);
  const lower = points[upperIndex - 1];
  const upper = points[upperIndex];
  if (upper.coverage === lower.coverage) return (lower.score + upper.score) / 2;

  const progress = (coverage - lower.coverage) / (upper.coverage - lower.coverage);
  return lower.score + (upper.score - lower.score) * progress;
}

export function calculateRoleFit(resumeSkills: string[], category: string) {
  const profile = profiles[category];
  if (!profile) return null;

  const normalizedResumeSkills = new Set(resumeSkills.map(normalizeSkill).filter(Boolean));
  const matchedSkills = profile.requiredSkills.filter((skill) =>
    normalizedResumeSkills.has(normalizeSkill(skill)),
  );
  const missingSkills = profile.requiredSkills.filter(
    (skill) => !normalizedResumeSkills.has(normalizeSkill(skill)),
  );
  const coverage = profile.requiredSkills.length
    ? matchedSkills.length / profile.requiredSkills.length
    : 0;

  const baseScore = scoreAtCoverage(profile, coverage);
  const effectiveScore = Math.max(
    Math.round(baseScore),
    Math.min(95, Math.round(28 + Math.min(1, coverage / 0.6) * 64)),
  );

  return {
    score: effectiveScore,
    coverage: Math.round(coverage * 100),
    matchedSkills,
    missingSkills,
    sampleCount: profile.samples,
    avgWords: profile.avgWords,
    metricsRate: profile.metricsRate,
  };
}

export function extractRoleFit(resumeText: string, category: string, extraSkills: string[] = []) {
  const profile = profiles[category];
  if (!profile) return null;

  const normalizedText = normalizeSkill(resumeText);
  const paddedText = ` ${normalizedText} `;
  const extraSet = new Set(extraSkills.map(normalizeSkill).filter(Boolean));

  const matchedSkills = profile.requiredSkills.filter(
    (skill) =>
      extraSet.has(normalizeSkill(skill)) || textContainsTerm(normalizedText, paddedText, skill),
  );

  return calculateRoleFit(matchedSkills, category);
}

export type CategoryPrediction = {
  category: string;
  label: string;
  confidence: number;
  matchedTerms: string[];
};

export function classifyResumeCategory(resumeText: string): {
  bestCategory: string;
  predictions: CategoryPrediction[];
} {
  const normalizedText = normalizeSkill(resumeText);
  const paddedText = ` ${normalizedText} `;

  const rawScores = datasetRoleCategories.map((category) => {
    const profile = profiles[category];
    let score = 0;
    const matchedTerms: string[] = [];

    for (const kw of profile.tfidfKeywords) {
      if (textContainsTerm(normalizedText, paddedText, kw.term)) {
        score += kw.weight * 4;
        if (matchedTerms.length < 6) matchedTerms.push(kw.term);
      }
    }

    for (const skill of profile.requiredSkills) {
      if (textContainsTerm(normalizedText, paddedText, skill)) {
        score += 0.04;
        if (matchedTerms.length < 8 && !matchedTerms.includes(skill)) {
          matchedTerms.push(skill);
        }
      }
    }

    const catLabel = category.toLowerCase().replace(/-/g, " ");
    if (textContainsTerm(normalizedText, paddedText, catLabel)) {
      score += 0.25;
    }

    return { category, rawScore: score, matchedTerms };
  });

  rawScores.sort((a, b) => b.rawScore - a.rawScore);
  const totalPositive = rawScores.slice(0, 5).reduce((sum, item) => sum + Math.max(0.01, item.rawScore), 0);

  const predictions: CategoryPrediction[] = rawScores.slice(0, 3).map((item, index) => {
    const share = totalPositive > 0 ? Math.round((Math.max(0.01, item.rawScore) / totalPositive) * 100) : 33;
    const confidence = index === 0 ? Math.max(38, Math.min(96, share + 15)) : Math.max(8, Math.min(65, share));
    return {
      category: item.category,
      label: formatRoleCategory(item.category),
      confidence,
      matchedTerms: item.matchedTerms,
    };
  });

  return {
    bestCategory: predictions[0]?.category ?? "INFORMATION-TECHNOLOGY",
    predictions,
  };
}
