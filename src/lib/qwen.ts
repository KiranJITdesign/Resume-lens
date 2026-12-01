import type { IssueColor, ResumeIssue, Severity } from "@/lib/api";

const OLLAMA_BASE_URL = (process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434").replace(/\/+$/, "");
export const QWEN_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5vl:3b";

export type QwenHealth = {
  connected: boolean;
  modelAvailable: boolean;
  model: string;
  baseUrl: string;
  installedModels: string[];
  error?: string;
};

type OllamaChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
};

export function stripImageDataPrefix(input: string): string {
  const commaIndex = input.indexOf(",");
  if (input.startsWith("data:") && commaIndex !== -1) {
    return input.slice(commaIndex + 1).trim();
  }
  return input.trim();
}

export async function checkQwenHealth(): Promise<QwenHealth> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      return {
        connected: false,
        modelAvailable: false,
        model: QWEN_MODEL,
        baseUrl: OLLAMA_BASE_URL,
        installedModels: [],
        error: `Ollama returned HTTP ${response.status}`,
      };
    }
    const payload = (await response.json()) as { models?: { name?: string }[] };
    const installedModels = (payload.models ?? [])
      .map((item) => item.name ?? "")
      .filter(Boolean);
    const modelBase = QWEN_MODEL.split(":")[0];
    const modelAvailable = installedModels.some(
      (name) => name === QWEN_MODEL || name.startsWith(`${modelBase}:`),
    );
    return {
      connected: true,
      modelAvailable,
      model: QWEN_MODEL,
      baseUrl: OLLAMA_BASE_URL,
      installedModels,
      ...(modelAvailable ? {} : { error: `Model ${QWEN_MODEL} is not installed in Ollama.` }),
    };
  } catch (err) {
    return {
      connected: false,
      modelAvailable: false,
      model: QWEN_MODEL,
      baseUrl: OLLAMA_BASE_URL,
      installedModels: [],
      error: err instanceof Error ? err.message : "Unable to reach Ollama service.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callOllamaChat(
  messages: OllamaChatMessage[],
  options: { json?: boolean; numPredict?: number; temperature?: number; timeoutMs?: number } = {},
): Promise<string> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 120_000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const body: Record<string, unknown> = {
      model: QWEN_MODEL,
      messages,
      stream: false,
      keep_alive: "10m",
      options: {
        temperature: options.temperature ?? 0.2,
        num_predict: options.numPredict ?? 750,
      },
    };
    if (options.json) {
      body.format = "json";
    }
    const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Qwen (${QWEN_MODEL}) request failed (${response.status}): ${text.slice(0, 200)}`);
    }
    const data = (await response.json()) as { message?: { content?: string } };
    const content = data.message?.content?.trim();
    if (!content) {
      throw new Error(`Qwen (${QWEN_MODEL}) returned an empty response.`);
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

function repairTruncatedJson(input: string): string {
  let out = "";
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    out += ch;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if ((ch === "}" || ch === "]") && stack[stack.length - 1] === ch) {
      stack.pop();
    }
  }

  if (inString) out += '"';
  out = out.replace(/,\s*$/, "");
  // If truncated right after `"key":` with no value, append null
  out = out.replace(/:\s*$/, ": null");
  while (stack.length > 0) {
    out = out.replace(/,\s*$/, "");
    out += stack.pop();
  }
  return out;
}

function parseJsonObject<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start !== -1 && end > start ? cleaned.slice(start, end + 1) : start !== -1 ? cleaned.slice(start) : cleaned;
  try {
    return JSON.parse(slice) as T;
  } catch {
    const repaired = repairTruncatedJson(start !== -1 ? cleaned.slice(start) : cleaned);
    return JSON.parse(repaired) as T;
  }
}

export async function extractTextFromImagesWithQwen(images: string[]): Promise<string> {
  const cleanImages = images.map(stripImageDataPrefix).filter(Boolean).slice(0, 2);
  if (cleanImages.length === 0) {
    throw new Error("No valid resume images provided for vision scanning.");
  }
  return callOllamaChat(
    [
      {
        role: "system",
        content:
          "You are an exact OCR and document scanner for resumes. Read all visible text accurately in reading order without inventing anything.",
      },
      {
        role: "user",
        content:
          "Extract all text from this resume image cleanly, preserving section headings (Summary, Experience, Education, Skills, Projects, Certifications) and bullet points. Output plain text only.",
        images: cleanImages,
      },
    ],
    { json: false, numPredict: 900, temperature: 0.1, timeoutMs: 120_000 },
  );
}

export type QwenAnalysisPayload = {
  candidateName?: string;
  targetTitle?: string;
  summaryFeedback?: string;
  strengths?: string[];
  qwenScore?: number;
  qwenAtsScore?: number;
  categoryScores?: {
    structure?: number;
    readability?: number;
    experience?: number;
    projects?: number;
    skills?: number;
  };
  detectedSkills?: string[];
  missingSkills?: string[];
  recommendedSkills?: string[];
  issues?: Array<{
    color?: string;
    severity?: string;
    section?: string;
    original?: string;
    issue?: string;
    reason?: string;
    suggestion?: string;
  }>;
  rewrite?: {
    before?: string;
    ats?: string;
    modern?: string;
    impact?: string;
  };
  interviewQuestions?: Array<{
    category?: string;
    question?: string;
    answer?: string;
  }>;
};

const VALID_COLORS = new Set<IssueColor>(["grammar", "formatting", "keywords", "improvement"]);
const VALID_SEVERITIES = new Set<Severity>(["Low", "Medium", "High"]);

function clampScore(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeIssues(rawIssues: QwenAnalysisPayload["issues"]): ResumeIssue[] {
  if (!Array.isArray(rawIssues)) return [];
  return rawIssues
    .filter((item) => item && (item.issue || item.suggestion))
    .slice(0, 6)
    .map((item, idx) => {
      const rawColor = String(item.color ?? "improvement").toLowerCase() as IssueColor;
      const color: IssueColor = VALID_COLORS.has(rawColor) ? rawColor : "improvement";
      const rawSev = String(item.severity ?? "Medium");
      const sevNorm = (rawSev.charAt(0).toUpperCase() + rawSev.slice(1).toLowerCase()) as Severity;
      const severity: Severity = VALID_SEVERITIES.has(sevNorm) ? sevNorm : "Medium";
      return {
        id: `qwen-issue-${idx + 1}`,
        color,
        severity,
        section: String(item.section || "Resume").slice(0, 60),
        original: String(item.original || "Section reviewed").slice(0, 240),
        issue: String(item.issue || "Opportunity to clarify impact").slice(0, 120),
        reason: String(item.reason || "Clearer specifics help hiring teams and ATS scanners evaluate fit.").slice(0, 280),
        suggestion: String(item.suggestion || "Rewrite with concrete actions, tools, and measurable outcomes.").slice(0, 320),
      };
    });
}

export async function analyzeResumeWithQwen(params: {
  resumeText: string;
  categoryLabel: string;
  datasetSkills: string[];
  datasetMatched: string[];
  datasetMissing: string[];
  datasetAvgWords: number;
  images?: string[];
}): Promise<{
  parsed: QwenAnalysisPayload;
  issues: ResumeIssue[];
  scores: {
    overall: number;
    ats: number;
    structure: number;
    readability: number;
    experience: number;
    projects: number;
    skills: number;
  };
}> {
  const truncatedText = params.resumeText.slice(0, 3400);
  const prompt = [
    `Evaluate this resume for "${params.categoryLabel}".`,
    `Dataset avg length: ${params.datasetAvgWords} words. Common role skills: ${params.datasetSkills.slice(0, 14).join(", ")}.`,
    `Matched skills: ${params.datasetMatched.slice(0, 10).join(", ") || "none"}. Missing skills: ${params.datasetMissing.slice(0, 8).join(", ") || "none"}.`,
    "",
    "Return ONE valid JSON object (real values only, never echo placeholder words) with these keys:",
    "candidateName (string or empty), targetTitle (string), summaryFeedback (2 concise sentences about this resume),",
    "strengths (array of 3 specific strengths found in the resume), qwenScore (int 0-100), qwenAtsScore (int 0-100),",
    "categoryScores ({structure, readability, experience, projects, skills} each 0-100),",
    "detectedSkills (array of up to 10 real skills found in resume), missingSkills (array of up to 6 missing skills), recommendedSkills (array of 4 complementary skills to learn),",
    "issues (array of 3-4 objects: {color: grammar|formatting|keywords|improvement, severity: High|Medium|Low, section, original, issue, reason, suggestion}),",
    "rewrite ({before, ats, modern, impact}),",
    "interviewQuestions (array of 2 objects: {category: Technical|Project, question, answer}).",
    "",
    "RESUME TEXT:",
    truncatedText,
  ].join("\n");

  const cleanImages = (params.images ?? []).map(stripImageDataPrefix).filter(Boolean).slice(0, 1);
  const raw = await callOllamaChat(
    [
      {
        role: "system",
        content:
          "You are an expert ATS Resume Scanner powered by Qwen2.5-VL. Quote actual lines from the resume and output strict concise JSON only.",
      },
      {
        role: "user",
        content: prompt,
        ...(cleanImages.length > 0 ? { images: cleanImages } : {}),
      },
    ],
    { json: true, numPredict: 1400, temperature: 0.15, timeoutMs: 120_000 },
  );

  const parsed = parseJsonObject<QwenAnalysisPayload>(raw);
  const issues = normalizeIssues(parsed.issues);
  const scores = {
    overall: clampScore(parsed.qwenScore, 72),
    ats: clampScore(parsed.qwenAtsScore, 75),
    structure: clampScore(parsed.categoryScores?.structure, 74),
    readability: clampScore(parsed.categoryScores?.readability, 76),
    experience: clampScore(parsed.categoryScores?.experience, 70),
    projects: clampScore(parsed.categoryScores?.projects, 68),
    skills: clampScore(parsed.categoryScores?.skills, 70),
  };

  return { parsed, issues, scores };
}

export async function chatWithQwen(params: {
  question: string;
  resumeText?: string;
  contextSummary?: string;
}): Promise<string> {
  const resumeSnippet = (params.resumeText ?? "").slice(0, 2800);
  const prompt = [
    params.contextSummary ? `Current resume analysis summary:\n${params.contextSummary}` : "",
    resumeSnippet ? `Resume excerpt:\n${resumeSnippet}` : "No resume uploaded yet.",
    `User question: ${params.question}`,
    "Give practical, concise, encouraging advice grounded in their actual resume (2-4 short sentences).",
  ]
    .filter(Boolean)
    .join("\n\n");

  return callOllamaChat(
    [
      {
        role: "system",
        content: "You are ResumeLens Career Sidekick powered by Qwen2.5-VL. Be specific, accurate, and concise.",
      },
      { role: "user", content: prompt },
    ],
    { json: false, numPredict: 260, temperature: 0.35, timeoutMs: 60_000 },
  );
}

export async function generateCoverLetterWithQwen(params: {
  resumeText: string;
  company: string;
  role: string;
  jobDescription?: string;
}): Promise<string> {
  const prompt = [
    `Write a tailored, authentic 3-paragraph cover letter for the role "${params.role}" at "${params.company}".`,
    params.jobDescription ? `Job description:\n${params.jobDescription.slice(0, 1500)}` : "",
    `Candidate resume:\n${params.resumeText.slice(0, 3200)}`,
    "Use only facts and skills actually supported by the resume. Output only the cover letter text.",
  ]
    .filter(Boolean)
    .join("\n\n");

  return callOllamaChat(
    [
      {
        role: "system",
        content: "You write crisp, genuine, ATS-friendly cover letters grounded strictly in the candidate's resume.",
      },
      { role: "user", content: prompt },
    ],
    { json: false, numPredict: 450, temperature: 0.35, timeoutMs: 90_000 },
  );
}
