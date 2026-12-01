import {
  analyzeResumeWithQwen,
  checkQwenHealth,
  extractTextFromImagesWithQwen,
  QWEN_MODEL,
} from "@/lib/qwen";
import {
  classifyResumeCategory,
  datasetMetadata,
  datasetRoleCategories,
  extractRoleFit,
  formatRoleCategory,
  getRoleProfile,
} from "@/lib/role-fit";
import type { AnalysisResult, ResumeIssue } from "@/lib/api";

const MAX_TEXT_LENGTH = 120_000;

function isPlaceholderText(value: unknown): boolean {
  const s = String(value ?? "").trim().toLowerCase();
  return (
    !s ||
    s === "string" ||
    s === "n/a" ||
    s === "none" ||
    s === "empty" ||
    /^\d+\s+short\s+strengths?$/.test(s) ||
    s === "short quote" ||
    s === "short title" ||
    s === "1 sentence" ||
    s === "unknown"
  );
}

function cleanOptionalText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return isPlaceholderText(trimmed) ? undefined : trimmed;
}

function mergeUniqueSkills(primary: string[], secondary: string[], limit: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...primary, ...secondary]) {
    const clean = String(item ?? "").trim();
    const key = clean.toLowerCase();
    if (!clean || clean.length > 42 || isPlaceholderText(clean) || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Send resume content and category as JSON." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid analysis request." }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const rawText = typeof payload.resumeText === "string" ? payload.resumeText : "";
  const rawCategory =
    typeof payload.category === "string" && payload.category.trim()
      ? payload.category.trim().toUpperCase()
      : "AUTO";
  const fileName =
    typeof payload.fileName === "string" && payload.fileName.trim()
      ? payload.fileName.trim().slice(0, 120)
      : "Uploaded_Resume.pdf";
  const pageImages = Array.isArray(payload.pageImages)
    ? payload.pageImages.filter((item): item is string => typeof item === "string" && item.length > 50).slice(0, 3)
    : [];

  if (rawText.length > MAX_TEXT_LENGTH) {
    return Response.json({ error: "Resume text is too long to analyze." }, { status: 413 });
  }

  if (rawCategory !== "AUTO" && !datasetRoleCategories.includes(rawCategory)) {
    return Response.json({ error: "Choose a supported dataset role category." }, { status: 400 });
  }

  if (!rawText.trim() && pageImages.length === 0) {
    return Response.json(
      { error: "Resume text or page image is required." },
      { status: 400 },
    );
  }

  const health = await checkQwenHealth();
  if (!health.connected || !health.modelAvailable) {
    return Response.json(
      {
        error: health.connected
          ? `Ollama is running, but model "${QWEN_MODEL}" is not available.`
          : `Local Qwen service (${QWEN_MODEL}) is not running on ${health.baseUrl}. Start Ollama and try again.`,
      },
      { status: 503 },
    );
  }

  let text = rawText.trim();
  let extractionMethod: AnalysisResult["extractionMethod"] =
    payload.extractionMethod === "dataset-sample"
      ? "dataset-sample"
      : payload.extractionMethod === "text"
        ? "text"
        : "pdf-text";

  try {
    if (text.length < 80 && pageImages.length > 0) {
      const ocrText = await extractTextFromImagesWithQwen(pageImages);
      text = ocrText.trim();
      extractionMethod = "qwen-vision-ocr";
    }
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? `Vision scan failed: ${err.message}`
            : "Qwen2.5-VL could not read the uploaded resume image.",
      },
      { status: 502 },
    );
  }

  if (!text || text.length < 20) {
    return Response.json(
      { error: "Could not extract enough readable text from this resume." },
      { status: 422 },
    );
  }

  const classification = classifyResumeCategory(text);
  const effectiveCategory =
    rawCategory === "AUTO" ? classification.bestCategory : rawCategory;
  const profile = getRoleProfile(effectiveCategory);
  const categoryLabel = formatRoleCategory(effectiveCategory);

  const sectionRules = [
    ["Contact details", /\b(email|e-mail|phone|mobile|linkedin|github|portfolio|@)\b/i],
    ["Professional summary", /\b(summary|profile|objective|about me|highlights)\b/i],
    ["Work experience", /\b(experience|employment|work history|career history)\b/i],
    ["Education", /\b(education|university|college|bachelor|master|b\.s\.|m\.s\.|degree)\b/i],
    ["Skills", /\b(skills|technologies|technical proficiencies|core qualifications|competencies)\b/i],
    ["Projects", /\b(projects|selected work|portfolio|key initiatives)\b/i],
    ["Certifications", /\b(certifications|certificates|licenses|accreditations)\b/i],
  ] as const;

  const sections = sectionRules.map(([name, pattern]) => {
    const present = pattern.test(text);
    const missingHints: Record<string, string> = {
      "Contact details": "Add an email address, phone number, or LinkedIn URL.",
      "Professional summary": "Add a crisp 2–3 line summary positioning your experience.",
      "Work experience": "Include a dedicated Experience section with reverse-chronological roles.",
      "Education": "Include your degree, institution, and graduation year.",
      "Skills": "Group your core technical and domain tools in a clear Skills section.",
      "Projects": "Add 1–3 concrete projects showing applied tools and outcomes.",
      "Certifications": "Add relevant certifications or omit this section if none apply.",
    };
    return {
      name,
      present,
      ...(!present ? { suggestion: missingHints[name] } : {}),
    };
  });

  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const wordStatusOk = wordCount >= 220 && wordCount <= 1150;
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
  const hasPhoneOrLink = /(?:\+?\d[\d\s().-]{7,}\d|linkedin\.com|github\.com)/i.test(text);
  const hasMetrics =
    /(?:\b\d+(?:\.\d+)?\s*(?:%|percent\b|users?\b|customers?\b|clients?\b|hours?\b|days?\b|weeks?\b|months?\b|years?\b|\+|x\b|k\b|m\b)|\$\s*\d)/i.test(
      text,
    );
  const hasActionVerbs =
    /\b(led|built|developed|designed|implemented|managed|created|improved|reduced|increased|launched|automated|analyzed|architected|delivered|coordinated|optimized)\b/i.test(
      text,
    );

  const prelimFit = extractRoleFit(text, effectiveCategory);
  let qwenResult: Awaited<ReturnType<typeof analyzeResumeWithQwen>>;

  try {
    qwenResult = await analyzeResumeWithQwen({
      resumeText: text,
      categoryLabel,
      datasetSkills: profile?.requiredSkills ?? [],
      datasetMatched: prelimFit?.matchedSkills ?? [],
      datasetMissing: prelimFit?.missingSkills ?? [],
      datasetAvgWords: profile?.avgWords ?? 700,
    });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : `Qwen (${QWEN_MODEL}) failed while analyzing the resume.`,
      },
      { status: 502 },
    );
  }

  const finalFit = extractRoleFit(
    text,
    effectiveCategory,
    qwenResult.parsed.detectedSkills ?? [],
  );

  const presentCount = sections.filter((s) => s.present).length;
  const detSectionScore = Math.round((presentCount / sections.length) * 100);
  const detLengthScore =
    wordCount >= 220 && wordCount <= 1150 ? 90 : wordCount >= 140 && wordCount <= 1500 ? 74 : 58;
  const detImpactScore = (hasMetrics ? 52 : 28) + (hasActionVerbs ? 38 : 20);
  const skillCoverage = finalFit?.coverage ?? 0;

  const structureScore = Math.round(detSectionScore * 0.55 + qwenResult.scores.structure * 0.45);
  const readabilityScore = Math.round(detLengthScore * 0.45 + qwenResult.scores.readability * 0.55);
  const experienceScore = Math.round(detImpactScore * 0.45 + qwenResult.scores.experience * 0.55);
  const projectsScore = qwenResult.scores.projects;
  const skillsScore = Math.max(
    Math.round(skillCoverage * 0.4 + qwenResult.scores.skills * 0.6),
    Math.min(95, skillCoverage + 15),
  );

  const detOverall = Math.round(
    structureScore * 0.24 +
      readabilityScore * 0.16 +
      experienceScore * 0.24 +
      projectsScore * 0.14 +
      skillsScore * 0.22,
  );
  const score = Math.max(
    25,
    Math.min(98, Math.round(detOverall * 0.55 + qwenResult.scores.overall * 0.45)),
  );
  const detAts = Math.round(
    detSectionScore * 0.38 +
      detLengthScore * 0.28 +
      (hasEmail || hasPhoneOrLink ? 90 : 50) * 0.16 +
      (hasMetrics ? 88 : 62) * 0.18,
  );
  const atsScore = Math.max(
    30,
    Math.min(98, Math.round(detAts * 0.5 + qwenResult.scores.ats * 0.5)),
  );
  const scoreLabel =
    score >= 85
      ? "Excellent"
      : score >= 70
        ? "Good"
        : score >= 55
          ? "Getting started"
          : "Needs attention";

  const existingSkills = mergeUniqueSkills(
    qwenResult.parsed.detectedSkills ?? [],
    finalFit?.matchedSkills ?? [],
    16,
  );
  const existingSet = new Set(existingSkills.map((s) => s.toLowerCase()));
  const missingSkills = mergeUniqueSkills(
    (finalFit?.missingSkills ?? []).filter((s) => !existingSet.has(s.toLowerCase())),
    (qwenResult.parsed.missingSkills ?? []).filter((s) => !existingSet.has(s.toLowerCase())),
    14,
  );
  const missingSet = new Set(missingSkills.map((s) => s.toLowerCase()));
  const recommendedSkills = mergeUniqueSkills(
    (qwenResult.parsed.recommendedSkills ?? []).filter(
      (s) => !existingSet.has(s.toLowerCase()) && !missingSet.has(s.toLowerCase()),
    ),
    (profile?.requiredSkills ?? []).filter(
      (s) => !existingSet.has(s.toLowerCase()) && !missingSet.has(s.toLowerCase()),
    ),
    6,
  );

  const issues: ResumeIssue[] = [...qwenResult.issues];
  const existingTitles = new Set(issues.map((i) => i.issue.toLowerCase()));

  if (issues.length < 3 && finalFit && finalFit.missingSkills.length > 0) {
    const topMissing = finalFit.missingSkills.slice(0, 4).join(", ");
    const title = `Add missing ${categoryLabel} keywords`;
    if (!existingTitles.has(title.toLowerCase())) {
      issues.push({
        id: `dataset-keywords-${issues.length + 1}`,
        color: "keywords",
        severity: "High",
        section: "Skills",
        original: `Matched ${existingSkills.slice(0, 4).join(", ") || "core skills"}`,
        issue: title,
        reason: `Across ${finalFit.sampleCount} ${categoryLabel} resumes in the dataset, these high-signal keywords frequently appear in shortlisted profiles.`,
        suggestion: `Where backed by your real work, weave in: ${topMissing}.`,
      });
    }
  }

  if (issues.length < 3 && !hasMetrics) {
    issues.push({
      id: `ats-metrics-${issues.length + 1}`,
      color: "improvement",
      severity: "High",
      section: "Work experience",
      original: "Experience bullets describe responsibilities without numeric outcomes.",
      issue: "Quantify impact with numbers and metrics",
      reason: `${profile?.metricsRate ?? 68}% of ${categoryLabel} resumes in archive (2) include measurable metrics like %, $, or volume.`,
      suggestion: "Rewrite key bullets using Action + Tool + Outcome (e.g., cut processing time by 30% or served 5,000+ users).",
    });
  }

  const missingCoreSections = sections.filter(
    (s) => !s.present && s.name !== "Certifications",
  );
  if (issues.length < 3 && missingCoreSections.length > 0) {
    const missingNames = missingCoreSections.map((s) => s.name).join(", ");
    issues.push({
      id: `ats-sections-${issues.length + 1}`,
      color: "formatting",
      severity: "Medium",
      section: "Structure",
      original: `Missing standard section heading(s): ${missingNames}`,
      issue: "Add missing standard ATS headings",
      reason: "Applicant Tracking Systems rely on clear section headers to categorize experience, education, and skills.",
      suggestion: `Include dedicated ${missingNames} heading(s) using standard plain-text titles.`,
    });
  }

  if (issues.length < 3) {
    issues.push({
      id: `ats-length-${issues.length + 1}`,
      color: "formatting",
      severity: "Low",
      section: "Summary & Length",
      original: `${wordCount} words detected across resume.`,
      issue: wordStatusOk
        ? "Keep bullet phrasing concise and scannable"
        : "Adjust resume length toward dataset benchmark",
      reason: `Typical ${categoryLabel} resumes in archive (2) average ${profile?.avgWords ?? 750} words.`,
      suggestion: wordStatusOk
        ? "Lead each bullet with a strong action verb and keep bullets to 1–2 lines."
        : wordCount < 220
          ? "Expand recent experience bullets with technical scope, tools, and measurable outcomes."
          : "Trim older or repetitive bullets so key achievements fit cleanly on 1–2 pages.",
    });
  }

  const cleanStrengths = Array.isArray(qwenResult.parsed.strengths)
    ? qwenResult.parsed.strengths
        .map((s) => String(s ?? "").trim())
        .filter((s) => !isPlaceholderText(s))
        .slice(0, 4)
    : [];

  const strengths =
    cleanStrengths.length > 0
      ? cleanStrengths
      : [
          `${presentCount} of ${sections.length} standard ATS resume sections detected`,
          `Matched ${existingSkills.length} relevant skills for ${categoryLabel}`,
          hasMetrics
            ? "Includes measurable numeric outcomes in experience bullets"
            : `Word count (${wordCount} words) aligned for ATS readability`,
        ];

  const candidateName = cleanOptionalText(qwenResult.parsed.candidateName);
  const targetTitle = cleanOptionalText(qwenResult.parsed.targetTitle) || categoryLabel;
  const summaryFeedback =
    cleanOptionalText(qwenResult.parsed.summaryFeedback) ||
    `Analyzed with ${QWEN_MODEL} against ${finalFit?.sampleCount ?? 100} resumes in ${categoryLabel}.`;

  const responseBody: AnalysisResult = {
    id: `scan-${Date.now()}`,
    fileName,
    analyzedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    candidateName,
    targetTitle,
    modelUsed: QWEN_MODEL,
    extractionMethod,
    extractedText: text,
    wordCount,
    score,
    atsScore,
    scoreLabel,
    summaryFeedback,
    strengths,
    roleFit: finalFit
      ? {
          score: finalFit.score,
          coverage: finalFit.coverage,
          category: categoryLabel,
          categoryKey: effectiveCategory,
          sampleCount: finalFit.sampleCount,
          avgWords: finalFit.avgWords,
          metricsRate: finalFit.metricsRate,
        }
      : undefined,
    datasetMatch: {
      source: datasetMetadata.source,
      totalResumes: datasetMetadata.datasetRows,
      categoryCount: datasetMetadata.categoryCount,
      detectedCategory: classification.bestCategory,
      detectedLabel: formatRoleCategory(classification.bestCategory),
      topCategories: classification.predictions,
    },
    categories: [
      { subject: "Structure", score: structureScore, fullMark: 100 },
      { subject: "Readability", score: readabilityScore, fullMark: 100 },
      { subject: "Experience", score: experienceScore, fullMark: 100 },
      { subject: "Projects", score: projectsScore, fullMark: 100 },
      { subject: "Skills", score: skillsScore, fullMark: 100 },
    ],
    issues,
    skills: {
      existing: existingSkills,
      missing: missingSkills,
      recommended: recommendedSkills,
    },
    sections,
    atsChecks: [
      {
        name: "Length & density",
        passed: wordStatusOk,
        detail: `${wordCount} words (dataset avg for ${categoryLabel}: ${profile?.avgWords ?? 750} words)`,
      },
      {
        name: "Contact details",
        passed: hasEmail || sections[0].present,
        detail: hasEmail
          ? "Email / contact details detected"
          : hasPhoneOrLink
            ? "Contact link or phone detected; consider adding email"
            : "No clear email or contact info detected",
      },
      {
        name: "Section headings",
        passed: presentCount >= 4,
        detail: `${presentCount} of ${sections.length} standard ATS sections detected`,
      },
      {
        name: "Measurable outcomes",
        passed: hasMetrics,
        detail: hasMetrics
          ? `Numbers/percentages found (${profile?.metricsRate ?? 65}% of dataset resumes include metrics)`
          : "No numeric results found — add metrics like % or $ impact",
      },
      {
        name: "Action verbs",
        passed: hasActionVerbs,
        detail: hasActionVerbs
          ? "Strong action verbs detected across bullets"
          : "Start bullets with strong action verbs (Built, Led, Improved)",
      },
      {
        name: "Scan method",
        passed: true,
        detail:
          extractionMethod === "qwen-vision-ocr"
            ? `Scanned via ${QWEN_MODEL} Vision OCR`
            : extractionMethod === "dataset-sample"
              ? "Loaded from archive (2) dataset & evaluated by Qwen2.5-VL"
              : `Text extracted & evaluated by ${QWEN_MODEL}`,
      },
    ],
    rewrite: qwenResult.parsed.rewrite?.before
      ? {
          before: String(qwenResult.parsed.rewrite.before),
          ats: String(qwenResult.parsed.rewrite.ats || qwenResult.parsed.rewrite.before),
          modern: String(qwenResult.parsed.rewrite.modern || qwenResult.parsed.rewrite.ats || qwenResult.parsed.rewrite.before),
          impact: String(qwenResult.parsed.rewrite.impact || qwenResult.parsed.rewrite.ats || qwenResult.parsed.rewrite.before),
        }
      : undefined,
    interviewQuestions: Array.isArray(qwenResult.parsed.interviewQuestions)
      ? qwenResult.parsed.interviewQuestions
          .filter((item) => item?.question && item?.answer)
          .slice(0, 5)
          .map((item) => ({
            category: String(item.category || "Technical"),
            question: String(item.question),
            answer: String(item.answer),
          }))
      : undefined,
  };

  return Response.json(responseBody, { headers: { "Cache-Control": "no-store" } });
}
