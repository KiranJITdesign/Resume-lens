export type IssueColor = "grammar" | "formatting" | "keywords" | "improvement";
export type Severity = "Low" | "Medium" | "High";

export type ResumeIssue = {
  id: string;
  color: IssueColor;
  severity: Severity;
  section: string;
  original: string;
  issue: string;
  reason: string;
  suggestion: string;
};

export type ResumeSummary = {
  id: string;
  name: string;
  role: string;
  category: string;
  updatedAt: string;
  score: number;
  atsScore: number;
  color: string;
  history: number[];
};

export type DatasetPrediction = {
  category: string;
  label: string;
  confidence: number;
  matchedTerms: string[];
};

export type InterviewItem = {
  category: string;
  question: string;
  answer: string;
};

export type RewriteBundle = {
  before: string;
  ats: string;
  modern: string;
  impact: string;
};

export type AnalysisResult = {
  id: string;
  fileName: string;
  analyzedAt: string;
  candidateName?: string;
  targetTitle?: string;
  modelUsed: string;
  extractionMethod: "pdf-text" | "qwen-vision-ocr" | "text" | "dataset-sample" | "sample";
  extractedText: string;
  wordCount: number;
  score: number;
  atsScore: number;
  scoreLabel: string;
  summaryFeedback: string;
  strengths: string[];
  roleFit?: {
    score: number;
    coverage: number;
    category: string;
    categoryKey: string;
    sampleCount?: number;
    avgWords?: number;
    metricsRate?: number;
  };
  datasetMatch?: {
    source: string;
    totalResumes: number;
    categoryCount: number;
    detectedCategory: string;
    detectedLabel: string;
    topCategories: DatasetPrediction[];
  };
  categories: { subject: string; score: number; fullMark: number }[];
  issues: ResumeIssue[];
  skills: { existing: string[]; missing: string[]; recommended: string[] };
  sections: { name: string; present: boolean; suggestion?: string }[];
  atsChecks: { name: string; passed: boolean; detail: string }[];
  rewrite?: RewriteBundle;
  interviewQuestions?: InterviewItem[];
};

export type DashboardData = {
  name: string;
  resumes: ResumeSummary[];
  weeklyScores: { day: string; score: number; ats: number }[];
};

export type HealthStatus = {
  connected: boolean;
  modelAvailable: boolean;
  model: string;
  baseUrl: string;
  installedModels: string[];
  datasetRows: number;
  categoryCount: number;
  error?: string;
};

export type DatasetSampleItem = {
  id: string;
  title: string;
  words: number;
  category: string;
  categoryLabel: string;
};

export const demoDashboard: DashboardData = {
  name: "Maya",
  resumes: [
    { id: "maya-swe", name: "Maya_Patel_Resume.pdf", role: "Senior Software Engineer", category: "INFORMATION-TECHNOLOGY", updatedAt: "Sample", score: 78, atsScore: 84, color: "mint", history: [61, 66, 64, 72, 78] },
    { id: "maya-product", name: "Product_Engineer_v2.pdf", role: "Product Engineer", category: "ENGINEERING", updatedAt: "Sample", score: 91, atsScore: 94, color: "lilac", history: [73, 76, 80, 86, 91] },
    { id: "maya-data", name: "Data_Analyst_2025.pdf", role: "Data Analyst", category: "FINANCE", updatedAt: "Sample", score: 67, atsScore: 72, color: "peach", history: [58, 62, 59, 65, 67] },
  ],
  weeklyScores: [
    { day: "Mon", score: 62, ats: 68 }, { day: "Tue", score: 66, ats: 71 },
    { day: "Wed", score: 65, ats: 73 }, { day: "Thu", score: 71, ats: 77 },
    { day: "Fri", score: 74, ats: 79 }, { day: "Sat", score: 76, ats: 82 },
    { day: "Sun", score: 78, ats: 84 },
  ],
};

export const mockAnalysis: AnalysisResult = {
  id: "sample-maya-swe",
  fileName: "Maya_Patel_Resume.pdf",
  analyzedAt: "Sample preview",
  candidateName: "Maya Patel",
  targetTitle: "Senior Software Engineer",
  modelUsed: "qwen2.5vl:3b",
  extractionMethod: "sample",
  extractedText:
    "Maya Patel — Senior Software Engineer. Full-stack engineer with 7 years building thoughtful, scalable products with React, TypeScript, Node.js, PostgreSQL, REST APIs, AWS, and CI/CD.",
  wordCount: 410,
  score: 78,
  atsScore: 84,
  scoreLabel: "Good",
  summaryFeedback:
    "Strong technical foundation and clear structure. Adding quantifiable metrics to your experience bullets and addressing key cloud keywords can push this resume past 90.",
  strengths: [
    "Clear reverse-chronological work history with recognizable headings",
    "Strong full-stack core across TypeScript, React, Node.js, and AWS",
    "Concise length well within ATS-friendly limits",
  ],
  roleFit: {
    score: 78,
    coverage: 64,
    category: "Information Technology",
    categoryKey: "INFORMATION-TECHNOLOGY",
    sampleCount: 120,
    avgWords: 782,
    metricsRate: 71,
  },
  categories: [
    { subject: "Structure", score: 88, fullMark: 100 },
    { subject: "Readability", score: 82, fullMark: 100 },
    { subject: "Experience", score: 74, fullMark: 100 },
    { subject: "Projects", score: 66, fullMark: 100 },
    { subject: "Skills", score: 80, fullMark: 100 },
  ],
  issues: [
    { id: "issue-1", color: "keywords", severity: "High", section: "Experience · Product Engineer", original: "Improved performance across several services.", issue: "Add a measurable result", reason: "Hiring teams can better understand your impact when a result has a number or clear outcome.", suggestion: "Improved API response times by 38% across 6 customer-facing services." },
    { id: "issue-2", color: "grammar", severity: "Medium", section: "Summary", original: "I has a passion for building great products.", issue: "Subject and verb do not agree", reason: "A small grammar fix makes your introduction feel polished and confident.", suggestion: "I have a passion for building great products." },
    { id: "issue-3", color: "formatting", severity: "Low", section: "Education", original: "B.S. Computer Science | 2018", issue: "Date format is inconsistent", reason: "The rest of your resume uses full month names. A consistent date style is easier to scan.", suggestion: "Bachelor of Science in Computer Science · May 2018" },
    { id: "issue-4", color: "improvement", severity: "Medium", section: "Projects", original: "Built an internal dashboard for the team.", issue: "Add tools and purpose", reason: "Naming your tools and the people who used the dashboard helps show the scope of your work.", suggestion: "Built a React and TypeScript dashboard used by 24 support teammates to track customer escalations." },
  ],
  skills: {
    existing: ["TypeScript", "React", "Node.js", "PostgreSQL", "REST APIs", "AWS", "CI/CD"],
    missing: ["SQL", "Project Management", "Troubleshooting", "Disaster Recovery"],
    recommended: ["Docker", "Kubernetes", "Observability", "System Design"],
  },
  sections: [
    { name: "Contact details", present: true }, { name: "Professional summary", present: true },
    { name: "Work experience", present: true }, { name: "Education", present: true },
    { name: "Skills", present: true }, { name: "Projects", present: true },
    { name: "Certifications", present: false, suggestion: "Add relevant certificates or remove this section if you do not have any." },
  ],
  atsChecks: [
    { name: "Length", passed: true, detail: "410 words · crisp 1-page ATS length" },
    { name: "Contact details", passed: true, detail: "Email and LinkedIn found" },
    { name: "Section headings", passed: true, detail: "6 common resume sections detected" },
    { name: "Measurable outcomes", passed: true, detail: "Numbers or measurable outcomes found" },
    { name: "File format", passed: true, detail: "PDF · readable by ATS screeners" },
  ],
  rewrite: {
    before: "Built and maintained services for the product team.",
    ats: "Built and maintained 6 Node.js REST services and PostgreSQL pipelines, achieving 99.9% uptime for 20,000+ users.",
    modern: "Shipped 6 TypeScript and Node.js services that lifted API reliability to 99.9% across 20,000+ monthly users.",
    impact: "Architected 6 core backend services serving 20,000+ users, cutting API latency by 38% and reaching 99.9% reliability.",
  },
  interviewQuestions: [
    { category: "Behavioral", question: "Tell me about a time you improved a process.", answer: "Describe the bottleneck, the automation or workflow improvement you introduced, and the measurable time or quality gain." },
    { category: "Technical", question: "How do you ensure API reliability under load?", answer: "Cover timeouts, retries with backoff, database indexing, monitoring/alerting, and load testing before release." },
    { category: "Project", question: "Walk me through a project you are most proud of.", answer: "Outline the user problem, your technical architecture choices, trade-offs, and concrete metrics after launch." },
  ],
};

export async function getDashboardData(): Promise<DashboardData> {
  const response = await fetch("/api/dashboard", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load dashboard data.");
  return response.json() as Promise<DashboardData>;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const response = await fetch("/api/health", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to check Qwen service health.");
  return response.json() as Promise<HealthStatus>;
}

export async function getDatasetSamples(category?: string): Promise<{
  categories: { key: string; label: string; samples: number; avgWords: number }[];
  samples: DatasetSampleItem[];
}> {
  const query = category && category !== "AUTO" ? `?category=${encodeURIComponent(category)}` : "";
  const response = await fetch(`/api/dataset${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load dataset catalog.");
  return response.json();
}

export async function loadDatasetSampleResume(sampleId: string, category: string): Promise<{
  id: string;
  category: string;
  fileName: string;
  resumeText: string;
}> {
  const response = await fetch(
    `/api/dataset?sampleId=${encodeURIComponent(sampleId)}&category=${encodeURIComponent(category)}`,
    { cache: "no-store" },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Unable to load sample resume from dataset.");
  }
  return response.json();
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read uploaded image."));
    reader.readAsDataURL(file);
  });
}

async function extractPdfContentClient(file: File): Promise<{
  resumeText: string;
  pageImages: string[];
}> {
  const { pdfjs } = await import("react-pdf");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const data = new Uint8Array(await file.arrayBuffer());
  const document = await pdfjs.getDocument({ data }).promise;
  const maxPages = Math.min(document.numPages, 4);
  const pages = await Promise.all(
    Array.from({ length: maxPages }, (_, index) => document.getPage(index + 1)),
  );
  const pageTexts = await Promise.all(
    pages.map(async (page) => {
      const content = await page.getTextContent();
      return content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
    }),
  );

  const resumeText = pageTexts.join("\n").replace(/\s+/g, " ").trim();
  const pageImages: string[] = [];

  // Render first 1-2 pages as images for Qwen2.5-VL when PDF is scanned or sparse
  const pagesToRender = resumeText.length < 120 ? Math.min(2, pages.length) : 1;
  for (let i = 0; i < pagesToRender; i += 1) {
    const page = pages[i];
    const viewport = page.getViewport({ scale: resumeText.length < 120 ? 1.5 : 1.0 });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    pageImages.push(canvas.toDataURL("image/jpeg", 0.85));
  }

  return { resumeText, pageImages };
}

export async function analyzeResume(
  file?: File,
  category = "AUTO",
  onStage?: (stepIndex: number) => void,
): Promise<AnalysisResult> {
  if (!file) throw new Error("Choose a PDF, image, or text resume before scanning.");

  onStage?.(0);
  const lower = file.name.toLowerCase();
  let resumeText = "";
  let pageImages: string[] = [];

  if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
    try {
      const extracted = await extractPdfContentClient(file);
      resumeText = extracted.resumeText;
      pageImages = extracted.pageImages;
    } catch {
      throw new Error("Could not open this PDF file. Please verify it is a valid PDF.");
    }
  } else if (
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|webp)$/i.test(lower)
  ) {
    const dataUrl = await fileToDataUrl(file);
    pageImages = [dataUrl];
  } else if (file.type.startsWith("text/") || /\.(txt|md)$/i.test(lower)) {
    resumeText = await file.text();
  } else {
    throw new Error("Unsupported file format. Upload a PDF, PNG/JPG image, or TXT resume.");
  }

  if (!resumeText.trim() && pageImages.length === 0) {
    throw new Error("Could not read text or pages from this file.");
  }

  onStage?.(1);
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      resumeText,
      pageImages,
      category,
      fileName: file.name,
    }),
  });

  onStage?.(2);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Resume analysis failed. Please try again.");
  }

  onStage?.(3);
  return response.json() as Promise<AnalysisResult>;
}

export async function analyzeResumeText(params: {
  resumeText: string;
  category?: string;
  fileName?: string;
  extractionMethod?: "text" | "dataset-sample";
}): Promise<AnalysisResult> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      resumeText: params.resumeText,
      category: params.category ?? "AUTO",
      fileName: params.fileName ?? "Resume.txt",
      extractionMethod: params.extractionMethod ?? "text",
    }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Resume analysis failed.");
  }
  return response.json() as Promise<AnalysisResult>;
}

export async function sendChatMessage(params: {
  question: string;
  resumeText?: string;
  contextSummary?: string;
}): Promise<{ reply: string; model: string }> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Unable to get response from Qwen.");
  }
  return response.json();
}

export async function generateCoverLetter(params: {
  resumeText: string;
  company: string;
  role: string;
  jobDescription?: string;
}): Promise<{ coverLetter: string; model: string }> {
  const response = await fetch("/api/cover-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Unable to generate cover letter.");
  }
  return response.json();
}
