"use client";

import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  CloudUpload,
  Copy,
  Cpu,
  Database,
  FileCheck2,
  FilePlus2,
  FileText,
  Filter,
  FolderOpen,
  Heart,
  Lightbulb,
  LockKeyhole,
  MessageCircle,
  MoreHorizontal,
  PanelsTopLeft,
  PenLine,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  WandSparkles,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { jsPDF } from "jspdf";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DiffViewer } from "@/components/diff-viewer";
import { IssuePopover } from "@/components/issue-popover";
import { RoadmapPath } from "@/components/roadmap-path";
import { ScoreGauge } from "@/components/score-gauge";
import { SkillChip } from "@/components/skill-chip";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip as HelpTooltip } from "@/components/ui/tooltip";
import {
  analyzeResume,
  analyzeResumeText,
  demoDashboard,
  generateCoverLetter,
  getDashboardData,
  getDatasetSamples,
  getHealthStatus,
  loadDatasetSampleResume,
  mockAnalysis,
  sendChatMessage,
} from "@/lib/api";
import {
  datasetRoleCategories,
  extractRoleFit,
  formatRoleCategory,
} from "@/lib/role-fit";

const ClientPdfPreview = dynamic(
  () => import("@/components/pdf-preview").then((module) => module.PdfPreview),
  { ssr: false },
);

const subscribe = () => () => undefined;
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const HISTORY_STORAGE_KEY = "resumelens_scans_v1";

const navGroups = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Dashboard", icon: PanelsTopLeft },
      { label: "Upload", icon: CloudUpload },
      { label: "Analysis", icon: Activity },
    ],
  },
  {
    title: "GROW YOUR CAREER",
    items: [
      { label: "Jobs", icon: BriefcaseBusiness },
      { label: "Roadmap", icon: Target },
      { label: "Improve", icon: WandSparkles },
      { label: "Cover letter", icon: PenLine },
      { label: "Interview prep", icon: MessageCircle },
    ],
  },
  {
    title: "YOUR LIBRARY",
    items: [
      { label: "Reports", icon: FileText },
      { label: "Analytics", icon: BarChart3 },
    ],
  },
];

const uploadSteps = [
  "Reading resume content",
  "Benchmarking against dataset",
  "Scanning with Qwen2.5-VL",
  "Building your ATS report",
];

const roles = ["AUTO", ...datasetRoleCategories];

const colorNames = {
  grammar: "Grammar & spelling",
  formatting: "Formatting",
  keywords: "Missing keywords",
  improvement: "Improvements",
};

const defaultQuestions = [
  {
    category: "Behavioral",
    question: "Tell me about a time you improved a process.",
    answer:
      "Describe the bottleneck you spotted, the concrete workflow or automation change you led, and the measurable time or reliability improvement.",
  },
  {
    category: "Technical",
    question: "How do you diagnose and prevent reliability bottlenecks?",
    answer:
      "Start by reproducing the issue and capturing baseline latency or error metrics, then profile bottlenecks and add targeted observability and tests.",
  },
  {
    category: "Project",
    question: "Walk me through a project you are proud of.",
    answer:
      "Explain the user problem, your specific role and tool choices, trade-offs made, and the quantifiable outcome after delivery.",
  },
  {
    category: "HR",
    question: "What kind of team environment helps you do your best work?",
    answer:
      "Highlight clear goals, open collaboration, constructive code/work reviews, and ownership over measurable user outcomes.",
  },
  {
    category: "Coding",
    question: "How do you verify quality before shipping changes?",
    answer:
      "Combine automated unit/integration tests, edge-case validation, static checks, and monitoring after rollout.",
  },
];

function getCardColor(index) {
  return ["mint", "lilac", "peach"][index % 3];
}

export function ResumeLensApp() {
  const [view, setView] = useState("Dashboard");
  const [tab, setTab] = useState("Overview");
  const [dashboard, setDashboard] = useState(demoDashboard);
  const [savedAnalyses, setSavedAnalyses] = useState({});
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const dark = mounted && resolvedTheme === "dark";

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewMime, setPreviewMime] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progressStep, setProgressStep] = useState(-1);

  const [analysis, setAnalysis] = useState(mockAnalysis);
  const [selectedIssue, setSelectedIssue] = useState(mockAnalysis.issues[0]);
  const [filterColor, setFilterColor] = useState("all");
  const [filterSeverity, setFilterSeverity] = useState("all");
  const [appliedIssues, setAppliedIssues] = useState([]);
  const [addedSections, setAddedSections] = useState([]);
  const [selectedKeywords, setSelectedKeywords] = useState([]);
  const [selectedRole, setSelectedRole] = useState("AUTO");
  const [skillsRole, setSkillsRole] = useState("INFORMATION-TECHNOLOGY");

  const [health, setHealth] = useState(null);
  const [datasetSamples, setDatasetSamples] = useState([]);
  const [sampleCategory, setSampleCategory] = useState("INFORMATION-TECHNOLOGY");
  const [loadingSampleId, setLoadingSampleId] = useState("");

  const [showChat, setShowChat] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [celebrationScore, setCelebrationScore] = useState(null);
  const [chatMessage, setChatMessage] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    {
      role: "assistant",
      text: "Hi! Upload a resume and ask me anything about ATS score, missing skills, or bullet rewrites.",
    },
  ]);

  useEffect(() => {
    let active = true;
    getDashboardData()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch(() => undefined);

    getHealthStatus()
      .then((status) => {
        if (active) setHealth(status);
      })
      .catch(() => {
        if (active) {
          setHealth({
            connected: false,
            modelAvailable: false,
            model: "qwen2.5vl:3b",
            baseUrl: "http://127.0.0.1:11434",
            installedModels: [],
            datasetRows: 2483,
            categoryCount: 24,
            error: "Unable to verify Ollama health.",
          });
        }
      });

    getDatasetSamples()
      .then((catalog) => {
        if (active) setDatasetSamples(catalog.samples ?? []);
      })
      .catch(() => undefined);

    Promise.resolve().then(() => {
      if (!active || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = {};
          const summaries = parsed.map((item, index) => {
            map[item.id] = item;
            return {
              id: item.id,
              name: item.fileName,
              role: item.roleFit?.category || item.targetTitle || "General",
              category: item.roleFit?.categoryKey || "INFORMATION-TECHNOLOGY",
              updatedAt: item.analyzedAt || "Saved",
              score: item.score,
              atsScore: item.atsScore,
              color: getCardColor(index),
              history: [Math.max(40, item.score - 12), Math.max(45, item.score - 6), item.score],
            };
          });
          setSavedAnalyses(map);
          setDashboard((prev) => ({
            ...prev,
            resumes: summaries,
            weeklyScores: parsed
              .slice()
              .reverse()
              .slice(-7)
              .map((item, idx) => ({
                day: `Scan ${idx + 1}`,
                score: item.score,
                ats: item.atsScore,
              })),
          }));
        }
      } catch {
        // Ignore invalid local storage state
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const filteredIssues = useMemo(
    () =>
      analysis.issues.filter(
        (issue) =>
          (filterColor === "all" || issue.color === filterColor) &&
          (filterSeverity === "all" || issue.severity === filterSeverity),
      ),
    [analysis.issues, filterColor, filterSeverity],
  );

  const activeIssue = selectedIssue ?? filteredIssues[0] ?? analysis.issues[0];

  function recordCompletedAnalysis(result) {
    setAnalysis(result);
    setSelectedIssue(result.issues[0] ?? null);
    setAppliedIssues([]);
    setAddedSections([]);
    setSelectedKeywords([]);
    if (result.roleFit?.categoryKey) {
      setSkillsRole(result.roleFit.categoryKey);
    }
    setSavedAnalyses((prev) => ({ ...prev, [result.id]: result }));

    const nextSummary = {
      id: result.id,
      name: result.fileName,
      role: result.roleFit?.category || result.targetTitle || "Analyzed Resume",
      category: result.roleFit?.categoryKey || "INFORMATION-TECHNOLOGY",
      updatedAt: result.analyzedAt || "Just now",
      score: result.score,
      atsScore: result.atsScore,
      color: "mint",
      history: [
        Math.max(35, result.score - 14),
        Math.max(40, result.score - 8),
        Math.max(45, result.score - 4),
        result.score,
      ],
    };

    setDashboard((prev) => {
      const existingReal = prev.resumes.filter((item) => !item.id.startsWith("maya-"));
      const nextResumes = [nextSummary, ...existingReal]
        .slice(0, 6)
        .map((item, idx) => ({ ...item, color: getCardColor(idx) }));
      const nextWeekly = nextResumes
        .slice()
        .reverse()
        .map((item, idx) => ({
          day: `Scan ${idx + 1}`,
          score: item.score,
          ats: item.atsScore,
        }));
      return {
        ...prev,
        resumes: nextResumes,
        weeklyScores: nextWeekly.length >= 2 ? nextWeekly : prev.weeklyScores,
      };
    });

    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const updated = [result, ...(Array.isArray(existing) ? existing : [])].slice(0, 6);
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore quota errors
      }
    }

    if (result.score >= 80) {
      setCelebrationScore(result.score);
    }
    setView("Analysis");
    setTab("Overview");
  }

  function selectFile(candidate) {
    if (!candidate) return;
    setUploadError("");
    const lower = candidate.name.toLowerCase();
    const isPdf = candidate.type === "application/pdf" || lower.endsWith(".pdf");
    const isImg =
      candidate.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(lower);
    const isTxt = candidate.type.startsWith("text/") || /\.(txt|md)$/i.test(lower);

    if (!isPdf && !isImg && !isTxt) {
      setUploadError(
        "Unsupported file type. Please choose a PDF, PNG/JPG image, or TXT resume.",
      );
      return;
    }
    if (candidate.size > 12 * 1024 * 1024) {
      setUploadError("This file is over 12 MB. Please choose a smaller resume file.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(candidate);
    setPreviewMime(isPdf ? "application/pdf" : isImg ? candidate.type || "image/png" : "text/plain");
    setPreviewUrl(isPdf || isImg ? URL.createObjectURL(candidate) : null);
  }

  async function startAnalysis() {
    if (!file) {
      setUploadError("Choose a resume file first and we’ll start scanning.");
      return;
    }
    setUploadError("");
    setUploading(true);
    setProgressStep(0);

    try {
      const result = await analyzeResume(file, selectedRole, (step) =>
        setProgressStep(step),
      );
      recordCompletedAnalysis(result);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Resume analysis failed. Please try again.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function scanDatasetSample(sample) {
    setUploadError("");
    setLoadingSampleId(sample.id);
    setUploading(true);
    setProgressStep(0);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setPreviewMime("text/plain");

    try {
      const loaded = await loadDatasetSampleResume(sample.id, sample.category);
      setProgressStep(1);
      const targetCat = selectedRole === "AUTO" ? loaded.category : selectedRole;
      setProgressStep(2);
      const result = await analyzeResumeText({
        resumeText: loaded.resumeText,
        category: targetCat,
        fileName: loaded.fileName,
        extractionMethod: "dataset-sample",
      });
      setProgressStep(3);
      recordCompletedAnalysis(result);
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Failed to analyze dataset sample resume.",
      );
    } finally {
      setLoadingSampleId("");
      setUploading(false);
    }
  }

  function openResume(resume) {
    setUploadError("");
    setAppliedIssues([]);
    if (resume && savedAnalyses[resume.id]) {
      const stored = savedAnalyses[resume.id];
      setFile(null);
      setPreviewUrl(null);
      setPreviewMime("text/plain");
      setAnalysis(stored);
      setSelectedIssue(stored.issues[0] ?? null);
      if (stored.roleFit?.categoryKey) setSkillsRole(stored.roleFit.categoryKey);
    } else if (resume) {
      setFile(null);
      setPreviewUrl(null);
      setPreviewMime("");
      setAnalysis({
        ...mockAnalysis,
        id: resume.id,
        fileName: resume.name,
        targetTitle: resume.role,
        score: resume.score,
        atsScore: resume.atsScore,
      });
      setSelectedIssue(mockAnalysis.issues[0]);
      if (resume.category) setSkillsRole(resume.category);
    }
    setView("Analysis");
    setTab("Overview");
  }

  function downloadReport() {
    const report = new jsPDF();
    report.setTextColor(48, 82, 62);
    report.setFont("helvetica", "bold");
    report.setFontSize(22);
    report.text("ResumeLens ATS Report", 18, 22);
    report.setFont("helvetica", "normal");
    report.setTextColor(105, 124, 111);
    report.setFontSize(10);
    report.text(
      `File: ${analysis.fileName}  ·  Model: ${analysis.modelUsed}  ·  ${new Date().toLocaleDateString()}`,
      18,
      30,
    );
    report.setDrawColor(218, 229, 219);
    report.line(18, 36, 192, 36);

    report.setTextColor(32, 54, 46);
    report.setFont("helvetica", "bold");
    report.setFontSize(14);
    report.text(`Overall Score: ${analysis.score}/100 (${analysis.scoreLabel})`, 18, 48);
    report.setFont("helvetica", "normal");
    report.setFontSize(11);
    report.text(
      `ATS Readability: ${analysis.atsScore}/100${analysis.roleFit ? `   ·   ${analysis.roleFit.category} Fit: ${analysis.roleFit.score}%` : ""}`,
      18,
      56,
    );

    report.setFontSize(10);
    report.setTextColor(73, 91, 83);
    const summaryLines = report.splitTextToSize(analysis.summaryFeedback || "", 172);
    report.text(summaryLines, 18, 66);

    let y = 66 + summaryLines.length * 5 + 8;
    report.setTextColor(48, 82, 62);
    report.setFont("helvetica", "bold");
    report.setFontSize(11);
    report.text("Key Improvements Suggested by Qwen2.5-VL:", 18, y);
    y += 8;

    analysis.issues.slice(0, 4).forEach((issue, index) => {
      if (y > 250) return;
      report.setTextColor(48, 82, 62);
      report.setFont("helvetica", "bold");
      report.setFontSize(10);
      report.text(`${index + 1}. [${issue.severity}] ${issue.issue} (${issue.section})`, 18, y);
      y += 5;
      report.setTextColor(105, 124, 111);
      report.setFont("helvetica", "normal");
      const lines = report.splitTextToSize(`Suggestion: ${issue.suggestion}`, 168);
      report.text(lines, 22, y);
      y += lines.length * 5 + 5;
    });

    if (y < 255) {
      report.setTextColor(48, 82, 62);
      report.setFont("helvetica", "bold");
      report.text("Matched Skills:", 18, y);
      y += 5;
      report.setFont("helvetica", "normal");
      report.setTextColor(73, 91, 83);
      const matched = report.splitTextToSize(
        analysis.skills.existing.join(", ") || "None detected",
        170,
      );
      report.text(matched, 18, y);
      y += matched.length * 5 + 5;
    }

    if (y < 268 && analysis.skills.missing.length > 0) {
      report.setTextColor(48, 82, 62);
      report.setFont("helvetica", "bold");
      report.text("Missing Dataset Skills to Consider:", 18, y);
      y += 5;
      report.setFont("helvetica", "normal");
      report.setTextColor(73, 91, 83);
      const missing = report.splitTextToSize(analysis.skills.missing.join(", "), 170);
      report.text(missing, 18, y);
    }

    const baseName = analysis.fileName.replace(/\.[^.]+$/, "");
    report.save(`${baseName}-ats-report.pdf`);
  }

  function applyFix(issue) {
    if (!issue || appliedIssues.includes(issue.id)) return;
    setAppliedIssues((current) => [...current, issue.id]);
  }

  function viewChange(nextView) {
    setView(nextView);
    setShowMobileMore(false);
    if (nextView === "Analysis") setTab("Overview");
  }

  async function handleChatSubmit(event) {
    event.preventDefault();
    const trimmed = chatMessage.trim();
    if (!trimmed || chatBusy) return;

    setChatMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setChatMessage("");
    setChatBusy(true);

    try {
      const contextSummary = `File: ${analysis.fileName}, Score: ${analysis.score}/100, ATS: ${analysis.atsScore}/100, Role: ${analysis.roleFit?.category || "General"}, Missing skills: ${analysis.skills.missing.slice(0, 6).join(", ")}`;
      const res = await sendChatMessage({
        question: trimmed,
        resumeText: analysis.extractedText,
        contextSummary,
      });
      setChatMessages((prev) => [...prev, { role: "assistant", text: res.reply }]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "Could not reach Qwen2.5-VL right now. Make sure Ollama is running.",
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  const viewTitle = view === "Analysis" ? "Resume analysis" : view;
  const qwenReady = health?.connected && health?.modelAvailable;

  return (
    <div className={`app-frame ${dark ? "theme-dark" : ""}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <button
          type="button"
          className="brand-lockup"
          onClick={() => viewChange("Dashboard")}
          aria-label="ResumeLens dashboard"
        >
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span>
            resume<span className="brand-lockup__accent">lens</span>
            <small>QWEN2.5-VL SCANNER</small>
          </span>
        </button>

        <div className="sidebar-profile">
          <div className="avatar avatar--large">RL</div>
          <div className="sidebar-profile__copy">
            <strong>
              {analysis.candidateName && analysis.candidateName.toLowerCase() !== "string"
                ? analysis.candidateName
                : "ResumeLens"}
            </strong>
            <span>{qwenReady ? "Qwen2.5-VL active" : "Local workspace"}</span>
          </div>
          <button
            className="icon-button sidebar-profile__menu"
            type="button"
            onClick={() => viewChange("Profile")}
            aria-label="Open profile settings"
          >
            <MoreHorizontal size={18} />
          </button>
        </div>

        <nav className="main-nav">
          {navGroups.map((group) => (
            <div key={group.title} className="nav-group">
              <span className="nav-group__label">{group.title}</span>
              {group.items.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  className={`nav-item ${view === label ? "nav-item--active" : ""}`}
                  type="button"
                  onClick={() => viewChange(label)}
                  aria-current={view === label ? "page" : undefined}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{label}</span>
                  {label === "Analysis" && <span className="nav-item__dot" />}
                </button>
              ))}
            </div>
          ))}
          <div className="nav-group nav-group--bottom">
            <span className="nav-group__label">ACCOUNT</span>
            <button
              className={`nav-item ${view === "Profile" ? "nav-item--active" : ""}`}
              type="button"
              onClick={() => viewChange("Profile")}
            >
              <Settings2 size={17} />
              <span>Profile &amp; settings</span>
            </button>
          </div>
        </nav>

        <div className="sidebar-tip">
          <div className="sidebar-tip__icon">
            <Database size={16} />
          </div>
          <p>
            <strong>2,483 dataset resumes.</strong>
            <br />
            Benchmarking 24 career categories locally with Qwen2.5-VL.
          </p>
          <span className="sidebar-tip__spark">✳</span>
        </div>

        <div className="sidebar-footer">
          <ShieldCheck size={14} />
          <span>100% local Ollama inference.</span>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>ResumeLens</span>
            <span className="breadcrumbs__slash">/</span>
            <strong>{viewTitle}</strong>
          </div>
          <div className="topbar__actions">
            <span
              className={`status-pill ${qwenReady ? "status-pill--ready" : "status-pill--warn"}`}
              title={
                health?.error ||
                `Connected to ${health?.baseUrl ?? "http://127.0.0.1:11434"}`
              }
            >
              <Cpu size={13} />
              <span>
                {health === null
                  ? "Checking Qwen…"
                  : qwenReady
                    ? "Qwen2.5-VL · Ready"
                    : "Qwen2.5-VL · Offline"}
              </span>
            </span>

            <HelpTooltip content="ATS means Applicant Tracking System, software employers use to parse and rank resumes.">
              <button
                className="icon-button topbar__help"
                type="button"
                aria-label="What does ATS mean?"
              >
                <CircleHelp size={17} />
              </button>
            </HelpTooltip>
            <ThemeToggle className="icon-button" />
            <button
              className="icon-button notification-button"
              type="button"
              aria-label="Scan latest resume"
              onClick={() => viewChange("Upload")}
            >
              <Bell size={17} />
              <span />
            </button>
            <button
              className="avatar"
              type="button"
              aria-label="Open profile"
              onClick={() => viewChange("Profile")}
            >
              RL
            </button>
          </div>
        </header>

        <div className="page-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              className="view-transition"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2 }}
            >
              {view === "Dashboard" && (
                <DashboardScreen
                  data={dashboard}
                  latestAnalysis={analysis}
                  onUpload={() => viewChange("Upload")}
                  onOpen={openResume}
                  onReport={downloadReport}
                />
              )}
              {view === "Upload" && (
                <UploadScreen
                  file={file}
                  error={uploadError}
                  uploading={uploading}
                  progressStep={progressStep}
                  onChoose={selectFile}
                  onStart={startAnalysis}
                  selectedRole={selectedRole}
                  setSelectedRole={setSelectedRole}
                  onClear={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setFile(null);
                    setPreviewUrl(null);
                    setPreviewMime("");
                    setUploadError("");
                  }}
                  datasetSamples={datasetSamples}
                  sampleCategory={sampleCategory}
                  setSampleCategory={setSampleCategory}
                  onScanSample={scanDatasetSample}
                  loadingSampleId={loadingSampleId}
                  qwenReady={qwenReady}
                />
              )}
              {view === "Analysis" && (
                <AnalysisScreen
                  analysis={analysis}
                  tab={tab}
                  setTab={setTab}
                  selectedIssue={activeIssue}
                  setSelectedIssue={setSelectedIssue}
                  filteredIssues={filteredIssues}
                  filterColor={filterColor}
                  setFilterColor={setFilterColor}
                  filterSeverity={filterSeverity}
                  setFilterSeverity={setFilterSeverity}
                  onApplyFix={applyFix}
                  appliedIssues={appliedIssues}
                  addedSections={addedSections}
                  onToggleSection={(name) =>
                    setAddedSections((prev) =>
                      prev.includes(name) ? prev : [...prev, name],
                    )
                  }
                  selectedKeywords={selectedKeywords}
                  onToggleKeyword={(word) =>
                    setSelectedKeywords((prev) =>
                      prev.includes(word)
                        ? prev.filter((item) => item !== word)
                        : [...prev, word],
                    )
                  }
                  previewUrl={previewUrl}
                  previewMime={previewMime}
                  selectedRole={skillsRole}
                  setSelectedRole={setSkillsRole}
                  onReport={downloadReport}
                  onNewScan={() => viewChange("Upload")}
                />
              )}
              {view !== "Dashboard" && view !== "Upload" && view !== "Analysis" && (
                <SecondaryScreen
                  view={view}
                  data={dashboard}
                  analysis={analysis}
                  onUpload={() => viewChange("Upload")}
                  onAnalysis={() => viewChange("Analysis")}
                  onReport={downloadReport}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <nav className="mobile-nav" aria-label="Mobile navigation">
          {[
            ["Dashboard", PanelsTopLeft],
            ["Upload", CloudUpload],
            ["Analysis", Activity],
            ["Jobs", BriefcaseBusiness],
            ["More", MoreHorizontal],
          ].map(([label, Icon]) => (
            <button
              key={label}
              type="button"
              className={
                label === view || (label === "More" && showMobileMore)
                  ? "mobile-nav__item mobile-nav__item--active"
                  : "mobile-nav__item"
              }
              onClick={() =>
                label === "More"
                  ? setShowMobileMore(!showMobileMore)
                  : viewChange(label)
              }
              aria-label={label === "More" ? "More sections" : label}
              aria-expanded={label === "More" ? showMobileMore : undefined}
              aria-current={view === label ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <AnimatePresence>
          {showMobileMore && (
            <motion.div
              className="mobile-more-menu"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              aria-label="More sections"
            >
              {navGroups
                .flatMap((group) => group.items)
                .filter((item) => !["Dashboard", "Upload", "Analysis", "Jobs"].includes(item.label))
                .map(({ label, icon: Icon }) => (
                  <button key={label} type="button" onClick={() => viewChange(label)}>
                    <Icon size={17} />
                    {label}
                  </button>
                ))}
              <button type="button" onClick={() => viewChange("Profile")}>
                <Settings2 size={17} />
                Profile &amp; settings
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <div className="chat-anchor">
        <AnimatePresence>
          {showChat && (
            <motion.section
              className="chat-panel"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              aria-label="Ask ResumeLens chat"
            >
              <header className="chat-panel__header">
                <span className="chat-avatar">
                  <Sparkles size={17} />
                </span>
                <div>
                  <strong>Ask Qwen2.5-VL</strong>
                  <small>Grounded in {analysis.fileName}</small>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setShowChat(false)}
                  aria-label="Close chat"
                >
                  <X size={17} />
                </button>
              </header>
              <div className="chat-panel__body">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={`${msg.role}-${idx}`}
                    className={`chat-bubble ${msg.role === "user" ? "chat-bubble--user" : ""}`}
                  >
                    <p>{msg.text}</p>
                  </div>
                ))}
                {chatBusy && (
                  <div className="chat-bubble">
                    <p>Thinking with Qwen2.5-VL…</p>
                  </div>
                )}
              </div>
              <form className="chat-panel__form" onSubmit={handleChatSubmit}>
                <input
                  aria-label="Ask a resume question"
                  placeholder="Ask about your resume…"
                  value={chatMessage}
                  onChange={(event) => setChatMessage(event.target.value)}
                />
                <button type="submit" aria-label="Send question" disabled={chatBusy}>
                  <Send size={16} />
                </button>
              </form>
            </motion.section>
          )}
        </AnimatePresence>

        <button
          type="button"
          className="chat-launcher"
          onClick={() => setShowChat(!showChat)}
          aria-expanded={showChat}
        >
          <span className="chat-launcher__icon">
            <Sparkles size={20} />
          </span>
          <span>Ask ResumeLens</span>
          {showChat ? <X size={16} /> : <span className="chat-launcher__online" />}
        </button>
      </div>

      <AnimatePresence>
        {celebrationScore !== null && (
          <Celebration
            score={celebrationScore}
            onClose={() => setCelebrationScore(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Celebration({ score, onClose }) {
  return (
    <motion.aside
      className="celebration-banner"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
    >
      <div className="celebration-confetti" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <i
            key={index}
            style={{
              left: `${(index * 23) % 100}%`,
              animationDelay: `${(index % 6) * 0.11}s`,
            }}
          />
        ))}
      </div>
      <span className="celebration-banner__icon">
        <Sparkles size={19} />
      </span>
      <div>
        <strong>Score {score}/100!</strong>
        <p>Your resume passed the {score >= 90 ? 90 : 80}-point benchmark.</p>
      </div>
      <button
        type="button"
        className="icon-button"
        onClick={onClose}
        aria-label="Dismiss celebration"
      >
        <X size={16} />
      </button>
    </motion.aside>
  );
}

function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="page-heading__action">{action}</div>}
    </div>
  );
}

function DashboardScreen({ data, latestAnalysis, onUpload, onOpen, onReport }) {
  const [compareOpen, setCompareOpen] = useState(false);
  const [firstId, setFirstId] = useState(data.resumes[0]?.id ?? "");
  const [secondId, setSecondId] = useState(data.resumes[1]?.id ?? data.resumes[0]?.id ?? "");

  const bestScore = Math.max(...data.resumes.map((r) => r.score), latestAnalysis.score);
  const latestResume = data.resumes[0];
  const latestScore = latestAnalysis.extractionMethod !== "sample" ? latestAnalysis.score : (latestResume?.score ?? 78);

  return (
    <>
      <PageHeading
        eyebrow="LOCAL QWEN2.5-VL WORKSPACE"
        title="Ready to scan your resume."
        description="Upload a PDF or resume image for Qwen2.5-VL analysis calibrated against 2,483 dataset resumes."
        action={
          <button className="button button--primary" type="button" onClick={onUpload}>
            <FilePlus2 size={17} /> Scan new resume
          </button>
        }
      />

      <section className="welcome-strip">
        <div className="welcome-strip__copy">
          <span className="welcome-strip__eyebrow">
            <Sparkles size={14} /> DATASET + VISION AI SCANNER
          </span>
          <h2>Scan, benchmark, and sharpen your resume.</h2>
          <p>
            Top recorded score is <strong>{bestScore}/100</strong>. Run a fresh scan on any PDF,
            scanned document, or dataset sample across 24 career categories.
          </p>
          <button
            type="button"
            className="text-link text-link--light"
            onClick={() => onOpen(latestResume)}
          >
            Open latest analysis <ArrowRight size={16} />
          </button>
        </div>
        <div className="welcome-strip__art" aria-hidden="true">
          <div className="orbit orbit--one" />
          <div className="orbit orbit--two" />
          <div className="strip-paper">
            <span />
            <span />
            <span />
            <i />
            <i />
          </div>
          <div className="strip-star">✳</div>
          <div className="strip-check">
            <Check size={18} />
          </div>
          <div className="strip-glint">✦</div>
        </div>
      </section>

      <div className="dashboard-stats">
        <section className="panel trend-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SCAN HISTORY</span>
              <h2>Score over scans</h2>
            </div>
            <span className="trend-period">
              <span className="trend-period__dot" /> Recent scans <ChevronDown size={14} />
            </span>
          </div>
          <div className="trend-legend">
            <span>
              <i className="legend-dot legend-dot--score" /> Resume score
            </span>
            <span>
              <i className="legend-dot legend-dot--ats" /> ATS score
            </span>
          </div>
          <div className="chart-wrap chart-wrap--dashboard">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.weeklyScores}
                margin={{ top: 10, right: 4, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#477c68" stopOpacity={0.17} />
                    <stop offset="100%" stopColor="#477c68" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 5"
                  vertical={false}
                  stroke="var(--chart-grid)"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  domain={[30, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted)", fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid var(--line)",
                    background: "var(--panel)",
                    color: "var(--ink)",
                    boxShadow: "0 8px 28px #18262012",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="Resume score"
                  stroke="#477c68"
                  strokeWidth={2.5}
                  fill="url(#scoreFill)"
                  activeDot={{ r: 5, fill: "#477c68", stroke: "var(--panel)", strokeWidth: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="ats"
                  name="ATS score"
                  stroke="#d79873"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="trend-footnote">
            <TrendingUp size={15} />
            <span>
              Best score in workspace: <strong>{bestScore}/100</strong>.
            </span>
          </div>
        </section>

        <section className="panel momentum-card">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">LATEST SCAN</span>
              <h2>{latestAnalysis.fileName}</h2>
            </div>
            <span className="card-flower" aria-hidden="true">
              ✳
            </span>
          </div>
          <div className="momentum-card__score">
            <ScoreGauge score={latestScore} size={116} strokeWidth={10} compact />
            <div>
              <strong>{latestAnalysis.scoreLabel}</strong>
              <p>
                {latestScore}/100 overall · ATS {latestAnalysis.atsScore}/100.
              </p>
            </div>
          </div>
          <div className="mini-divider" />
          <div className="momentum-card__footer">
            <span>
              <Clock3 size={14} /> {latestAnalysis.analyzedAt || "Ready"}
            </span>
            <button
              type="button"
              className="text-link"
              onClick={() => onOpen(latestResume)}
            >
              See analysis <ArrowRight size={14} />
            </button>
          </div>
        </section>
      </div>

      <section className="resume-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOUR SCANS</span>
            <h2>Recent resume evaluations</h2>
          </div>
          <div className="resume-section__actions">
            {data.resumes.length >= 2 && (
              <button
                className="text-link"
                type="button"
                onClick={() => setCompareOpen(true)}
              >
                Compare two resumes <ArrowRight size={14} />
              </button>
            )}
            <button
              className="button button--secondary button--small"
              type="button"
              onClick={onUpload}
            >
              <Upload size={15} /> Scan a resume
            </button>
          </div>
        </div>
        <div className="resume-grid">
          {data.resumes.map((resume) => (
            <ResumeCard
              key={resume.id}
              resume={resume}
              onOpen={() => onOpen(resume)}
              onReport={onReport}
            />
          ))}
          <button className="add-resume-card" type="button" onClick={onUpload}>
            <span className="add-resume-card__icon">
              <FilePlus2 size={20} />
            </span>
            <strong>Scan another resume</strong>
            <span>PDF, scanned PDF, or PNG/JPG</span>
            <span className="add-resume-card__arrow">
              <ArrowRight size={16} />
            </span>
          </button>
        </div>
      </section>

      <div className="dashboard-bottom">
        <div className="kind-note">
          <span className="kind-note__icon">
            <Lightbulb size={18} />
          </span>
          <div>
            <strong>Tip for higher ATS selection scores</strong>
            <p>
              Include clear section headings, role-specific skills from the dataset, and
              quantifiable results (%, $, time saved) in experience bullets.
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Open upload"
            onClick={onUpload}
          >
            <ArrowRight size={18} />
          </button>
        </div>
        <div className="privacy-note">
          <LockKeyhole size={15} />
          <span>Runs locally on Ollama Qwen2.5-VL.</span>
        </div>
      </div>

      {compareOpen && data.resumes.length >= 2 && (
        <CompareDialog
          resumes={data.resumes}
          firstId={firstId}
          secondId={secondId}
          onFirstChange={setFirstId}
          onSecondChange={setSecondId}
          onClose={() => setCompareOpen(false)}
        />
      )}
    </>
  );
}

function CompareDialog({
  resumes,
  firstId,
  secondId,
  onFirstChange,
  onSecondChange,
  onClose,
}) {
  const first = resumes.find((resume) => resume.id === firstId) ?? resumes[0];
  const second = resumes.find((resume) => resume.id === secondId) ?? resumes[1] ?? resumes[0];

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <header>
          <div>
            <span className="eyebrow">VERSION TO VERSION</span>
            <DialogTitle id="compare-title">Two scans, side by side.</DialogTitle>
          </div>
          <DialogClose asChild>
            <button type="button" className="icon-button" aria-label="Close comparison">
              <X size={18} />
            </button>
          </DialogClose>
        </header>
        <DialogDescription>
          Compare overall scores and ATS readability across your scanned resumes.
        </DialogDescription>
        <div className="compare-selects">
          <label>
            <span>First resume</span>
            <select
              value={first.id}
              onChange={(event) => {
                const value = event.target.value;
                onFirstChange(value);
                if (value === second.id) onSecondChange(first.id);
              }}
            >
              {resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.name}
                </option>
              ))}
            </select>
          </label>
          <ArrowRight size={17} />
          <label>
            <span>Compare with</span>
            <select
              value={second.id}
              onChange={(event) => onSecondChange(event.target.value)}
            >
              {resumes
                .filter((resume) => resume.id !== first.id)
                .map((resume) => (
                  <option key={resume.id} value={resume.id}>
                    {resume.name}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <div className="compare-scores">
          <div>
            <span className="eyebrow">{first.name}</span>
            <strong>
              {first.score}
              <small>/100</small>
            </strong>
            <span>ATS {first.atsScore} · {first.role}</span>
          </div>
          <div className="compare-delta">
            <TrendingUp size={15} /> {Math.abs(second.score - first.score)} points{" "}
            {second.score >= first.score ? "higher" : "lower"}
          </div>
          <div>
            <span className="eyebrow">{second.name}</span>
            <strong>
              {second.score}
              <small>/100</small>
            </strong>
            <span>ATS {second.atsScore} · {second.role}</span>
          </div>
        </div>

        <DiffViewer
          leftLabel={first.name}
          rightLabel={second.name}
          before={`Role: ${first.role} · Resume score ${first.score}/100 · ATS ${first.atsScore}/100`}
          after={`Role: ${second.role} · Resume score ${second.score}/100 · ATS ${second.atsScore}/100`}
        />
        <footer>
          <DialogClose asChild>
            <button type="button" className="button button--quiet button--small">
              Close comparison
            </button>
          </DialogClose>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

function ResumeCard({ resume, onOpen, onReport }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <article className="resume-card">
      <div className={`resume-card__top resume-card__top--${resume.color}`}>
        <div className="resume-card__file-icon">
          <FileText size={21} />
        </div>
        <button
          className="icon-button resume-card__menu"
          type="button"
          aria-label={`More actions for ${resume.name}`}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <MoreHorizontal size={19} />
        </button>
        {menuOpen && (
          <div className="resume-menu">
            <button type="button" onClick={onOpen}>
              View analysis
            </button>
            <button type="button" onClick={onReport}>
              Download report
            </button>
          </div>
        )}
        <div className="resume-card__name">
          <strong>{resume.name}</strong>
          <span>{resume.role}</span>
        </div>
      </div>

      <div className="resume-card__body">
        <div className="resume-card__scores">
          <div>
            <ScoreGauge score={resume.score} size={60} strokeWidth={6} compact />
            <span>Resume score</span>
          </div>
          <div className="resume-card__ats">
            <span className="resume-card__ats-icon">
              <ShieldCheck size={15} />
            </span>
            <strong>{resume.atsScore}</strong>
            <span>ATS score</span>
          </div>
          <div className="spark-wrap">
            <span>Trend</span>
            <ResponsiveContainer width="100%" height={32}>
              <LineChart
                data={resume.history.map((score, index) => ({ index, score }))}
              >
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#689781"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="resume-card__bottom">
          <span>
            <Clock3 size={13} /> {resume.updatedAt}
          </span>
          <button className="text-link" type="button" onClick={onOpen}>
            View analysis <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}

function UploadScreen({
  file,
  error,
  uploading,
  progressStep,
  onChoose,
  onStart,
  selectedRole,
  setSelectedRole,
  onClear,
  datasetSamples,
  sampleCategory,
  setSampleCategory,
  onScanSample,
  loadingSampleId,
  qwenReady,
}) {
  const [dragging, setDragging] = useState(false);

  const visibleSamples = useMemo(
    () =>
      datasetSamples
        .filter((s) => !sampleCategory || s.category === sampleCategory)
        .slice(0, 4),
    [datasetSamples, sampleCategory],
  );

  return (
    <>
      <PageHeading
        eyebrow="QWEN2.5-VL RESUME SCANNER"
        title="Scan your resume."
        description="Drop a text PDF, scanned PDF, or resume image (PNG/JPG). Qwen2.5-VL reads the document and benchmarks it against the 24-category dataset."
      />

      <div className="upload-layout">
        <section className="upload-main">
          <div
            className={`dropzone ${dragging ? "dropzone--dragging" : ""} ${file ? "dropzone--ready" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              onChoose(event.dataTransfer.files[0]);
            }}
          >
            <input
              id="resume-pdf-input"
              type="file"
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp,text/plain,.txt,.md"
              className="visually-hidden"
              onChange={(event) => onChoose(event.target.files?.[0])}
              aria-label="Choose a resume file"
            />
            {!file ? (
              <>
                <div className="upload-illustration" aria-hidden="true">
                  <div className="upload-illustration__paper">
                    <span />
                    <span />
                    <span />
                    <i />
                  </div>
                  <div className="upload-illustration__cloud">
                    <CloudUpload size={24} />
                  </div>
                  <div className="upload-illustration__spark">✳</div>
                </div>
                <h2>Drop your resume here</h2>
                <p>
                  Supports text PDFs, scanned image PDFs, and PNG/JPG screenshots via Qwen2.5-VL.
                </p>
                <label htmlFor="resume-pdf-input" className="button button--primary">
                  <FolderOpen size={17} /> Choose resume file
                </label>
                <span className="dropzone__support">
                  PDF, PNG, JPG, WEBP, or TXT · up to 12 MB
                </span>
              </>
            ) : (
              <>
                <div className="selected-file">
                  <div className="selected-file__icon">
                    <FileCheck2 size={23} />
                  </div>
                  <div>
                    <strong>{file.name}</strong>
                    <span>
                      {(file.size / 1024 / 1024).toFixed(2)} MB · Ready for Qwen2.5-VL scan
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={onClear}
                    aria-label="Remove selected file"
                  >
                    <X size={17} />
                  </button>
                </div>
                <h2>Ready to scan.</h2>
                <p>Choose a target category or let the dataset classifier auto-detect it.</p>
                <label className="upload-role-select">
                  <span>Target role category (24 dataset roles)</span>
                  <select
                    value={selectedRole}
                    onChange={(event) => setSelectedRole(event.target.value)}
                  >
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {formatRoleCategory(role)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </label>
                <button
                  type="button"
                  className="button button--primary button--wide"
                  onClick={onStart}
                  disabled={uploading}
                >
                  {uploading ? (
                    "Scanning with Qwen2.5-VL…"
                  ) : (
                    <>
                      <Sparkles size={17} /> Scan &amp; analyze resume
                    </>
                  )}
                </button>
                <span className="dropzone__support">
                  {qwenReady
                    ? "Local Ollama qwen2.5vl:3b is online and ready."
                    : "Note: Start Ollama (or run start-app.bat) so Qwen2.5-VL can scan."}
                </span>
              </>
            )}
          </div>

          {error && (
            <p className="upload-error" role="alert">
              <CircleHelp size={16} />
              {error}
            </p>
          )}

          {uploading && (
            <section className="progress-panel" aria-live="polite">
              <div className="progress-panel__heading">
                <span className="eyebrow">QWEN2.5-VL SCAN IN PROGRESS</span>
                <span className="progress-panel__percent">
                  {Math.round(((Math.max(0, progressStep) + 1) / uploadSteps.length) * 100)}%
                </span>
              </div>
              <div className="progress-track">
                <motion.span
                  animate={{
                    width: `${((Math.max(0, progressStep) + 1) / uploadSteps.length) * 100}%`,
                  }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              <ol className="progress-steps">
                {uploadSteps.map((step, index) => (
                  <li
                    key={step}
                    className={
                      index < progressStep
                        ? "progress-step progress-step--done"
                        : index === progressStep
                          ? "progress-step progress-step--active"
                          : "progress-step"
                    }
                  >
                    <span>
                      {index < progressStep ? (
                        <Check size={13} />
                      ) : index === progressStep ? (
                        <span className="progress-step__spinner" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <strong>{step}</strong>
                    <small>
                      {index === 0
                        ? "Extracting text or rendering pages…"
                        : index === 1
                          ? "Matching against 24 categories…"
                          : index === 2
                            ? "Running Qwen2.5-VL evaluation…"
                            : "Formatting ATS & skill insights…"}
                    </small>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {datasetSamples.length > 0 && (
            <section className="dataset-samples-box">
              <div className="dataset-samples-box__head">
                <div>
                  <span className="eyebrow">TEST WITH ARCHIVE (2) DATASET</span>
                  <strong>Scan a real sample resume in one click</strong>
                </div>
                <select
                  aria-label="Filter sample category"
                  value={sampleCategory}
                  onChange={(event) => setSampleCategory(event.target.value)}
                >
                  {datasetRoleCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatRoleCategory(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sample-pills">
                {visibleSamples.map((sample) => (
                  <button
                    key={`${sample.category}-${sample.id}`}
                    type="button"
                    className="sample-pill"
                    disabled={uploading}
                    onClick={() => onScanSample(sample)}
                  >
                    <FileText size={14} />
                    <span>
                      <strong>{sample.title}</strong>
                      <small>
                        {sample.categoryLabel} · {sample.words} words · ID #{sample.id}
                      </small>
                    </span>
                    <span className="sample-pill__cta">
                      {loadingSampleId === sample.id ? "Scanning…" : "Scan →"}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="upload-privacy">
            <LockKeyhole size={16} />
            <span>
              <strong>Runs 100% locally.</strong> Your file is analyzed by Ollama{" "}
              <code>qwen2.5vl:3b</code> on your computer and never leaves localhost.
            </span>
          </div>
        </section>

        <aside className="upload-aside">
          <span className="upload-aside__stamp">
            <Sparkles size={15} /> HOW THE SCANNER WORKS
          </span>
          <h2>
            Vision AI +
            <br />
            Dataset Fit.
          </h2>
          <p>
            Combines local Qwen2.5-VL multimodal reading with statistical benchmarks from 2,483
            resumes across 24 industries.
          </p>
          <div className="upload-steps-aside">
            <div>
              <span>01</span>
              <p>
                <strong>Reads PDFs &amp; scans</strong>
                <small>Uses text layer or Qwen2.5-VL Vision OCR automatically.</small>
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <strong>Classifies your role</strong>
                <small>Matches TF-IDF &amp; skills across all 24 dataset categories.</small>
              </p>
            </div>
            <div>
              <span>03</span>
              <p>
                <strong>Actionable feedback</strong>
                <small>Specific line-level suggestions, rewrites, and ATS checks.</small>
              </p>
            </div>
          </div>
          <div className="upload-aside__quote">
            <span>“</span>
            <p>
              Built for real ATS checks—showing what is already strong and which measurable edits
              unlock the next score tier.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function AnalysisScreen({
  analysis,
  tab,
  setTab,
  selectedIssue,
  setSelectedIssue,
  filteredIssues,
  filterColor,
  setFilterColor,
  filterSeverity,
  setFilterSeverity,
  onApplyFix,
  appliedIssues,
  addedSections,
  onToggleSection,
  selectedKeywords,
  onToggleKeyword,
  previewUrl,
  previewMime,
  selectedRole,
  setSelectedRole,
  onReport,
  onNewScan,
}) {
  const tabs = ["Overview", "Mistakes", "Structure", "ATS", "Skills"];
  const topIssues = analysis.issues.slice(0, 3);
  const scanBadge =
    analysis.extractionMethod === "qwen-vision-ocr"
      ? "Qwen2.5-VL Vision OCR"
      : analysis.extractionMethod === "dataset-sample"
        ? "Dataset Sample + Qwen2.5-VL"
        : analysis.extractionMethod === "sample"
          ? "Demo Preview"
          : `PDF Text + ${analysis.modelUsed}`;

  return (
    <>
      <PageHeading
        eyebrow="YOUR RESUME, ANALYZED BY QWEN2.5-VL"
        title={
          analysis.score >= 85
            ? "Strong resume, polished and ATS-ready."
            : analysis.score >= 70
              ? "A solid foundation, with clear wins ahead."
              : "Clear next steps to boost your ATS score."
        }
        description={analysis.summaryFeedback}
        action={
          <div style={{ display: "flex", gap: 8 }}>
            <button className="button button--quiet" type="button" onClick={onNewScan}>
              <Upload size={15} /> New scan
            </button>
            <button className="button button--secondary" type="button" onClick={onReport}>
              <ArrowDownToLine size={16} /> Download report
            </button>
          </div>
        }
      />

      <div className="analysis-title-row">
        <div className="analysis-file">
          <span className="analysis-file__icon">
            <FileText size={17} />
          </span>
          <span>
            <strong>{analysis.fileName}</strong>
            <small>
              {analysis.analyzedAt} · {analysis.wordCount} words ·{" "}
              <span className="analysis-file__good">
                <CheckCircle2 size={12} /> {scanBadge}
              </span>
            </small>
          </span>
        </div>
        <span className="eyebrow">
          {analysis.roleFit ? analysis.roleFit.category : "General"}
        </span>
      </div>

      <div className="analysis-tabs" role="tablist" aria-label="Analysis sections">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={tab === item ? "analysis-tab analysis-tab--active" : "analysis-tab"}
            onClick={() => setTab(item)}
          >
            {item}
            {item === "Mistakes" && (
              <span className="tab-count">{analysis.issues.length}</span>
            )}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          className="analysis-tab-content"
          role="tabpanel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          transition={{ duration: 0.16 }}
        >
          {tab === "Overview" && (
            <OverviewTab
              analysis={analysis}
              topIssues={topIssues}
              setTab={setTab}
              setSelectedIssue={setSelectedIssue}
              appliedIssues={appliedIssues}
            />
          )}
          {tab === "Mistakes" && (
            <MistakesTab
              analysis={analysis}
              selectedIssue={selectedIssue}
              setSelectedIssue={setSelectedIssue}
              filteredIssues={filteredIssues}
              filterColor={filterColor}
              setFilterColor={setFilterColor}
              filterSeverity={filterSeverity}
              setFilterSeverity={setFilterSeverity}
              onApplyFix={onApplyFix}
              appliedIssues={appliedIssues}
              previewUrl={previewUrl}
              previewMime={previewMime}
            />
          )}
          {tab === "Structure" && (
            <StructureTab
              sections={analysis.sections}
              addedSections={addedSections}
              onToggleSection={onToggleSection}
            />
          )}
          {tab === "ATS" && (
            <AtsTab
              analysis={analysis}
              selectedKeywords={selectedKeywords}
              onToggleKeyword={onToggleKeyword}
            />
          )}
          {tab === "Skills" && (
            <SkillsTab
              analysis={analysis}
              selectedRole={selectedRole}
              setSelectedRole={setSelectedRole}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function OverviewTab({ analysis, topIssues, setTab, setSelectedIssue, appliedIssues }) {
  const nextMilestone = analysis.score >= 90 ? 95 : analysis.score >= 80 ? 90 : 80;

  return (
    <>
      <div className="overview-hero">
        <div className="overview-hero__score">
          <ScoreGauge score={analysis.score} size={166} strokeWidth={14} />
          <div className="overview-hero__meaning">
            <span className="score-label">
              <span /> {analysis.scoreLabel}
            </span>
            <h2>
              {analysis.score >= 85
                ? "Very strong profile."
                : analysis.score >= 70
                  ? "Solid foundation."
                  : "High growth potential."}
            </h2>
            <p>
              Score <strong>{analysis.score}/100</strong>.{" "}
              {analysis.score >= 90
                ? "Your resume hits nearly every ATS and role signal."
                : `Applying the top ${topIssues.length} Qwen suggestions can lift you toward ${nextMilestone}+.`}
            </p>
            <button
              type="button"
              className="text-link"
              onClick={() => setTab("Mistakes")}
            >
              Review line-by-line suggestions <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className="ats-summary">
          <div className="ats-summary__icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <span className="eyebrow">
              ATS READABILITY{" "}
              <button
                type="button"
                className="tooltip-trigger"
                title="Measures standard headings, contact clarity, length, and metrics."
                aria-label="What is ATS?"
              >
                <CircleHelp size={13} />
              </button>
            </span>
            <strong>
              {analysis.atsScore}
              <small>/100</small>
            </strong>
            <p>
              {analysis.atsScore >= 80
                ? "Easy for Applicant Tracking Systems to parse cleanly."
                : "Tightening sections and metrics will improve ATS parsing."}
            </p>
          </div>
          <span className="ats-summary__trend">
            <Cpu size={13} /> {analysis.modelUsed}
          </span>
        </div>

        {analysis.roleFit && (
          <div className="selection-summary">
            <span className="eyebrow">DATASET ROLE FIT</span>
            <strong>
              {analysis.roleFit.score}
              <small>%</small>
            </strong>
            <h3>{analysis.roleFit.category}</h3>
            <p>
              {analysis.roleFit.coverage}% dataset skill coverage across{" "}
              {analysis.roleFit.sampleCount ?? 100} resumes in this category.
            </p>
          </div>
        )}
      </div>

      {analysis.strengths?.length > 0 && (
        <section className="overview-strengths panel">
          <div>
            <span className="eyebrow">DETECTED STRENGTHS</span>
            <ul>
              {analysis.strengths.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={14} /> {item}
                </li>
              ))}
            </ul>
          </div>
          {analysis.datasetMatch?.topCategories?.length > 0 && (
            <div className="dataset-predictions">
              <span className="eyebrow">
                TOP DATASET MATCHES ({analysis.datasetMatch.totalResumes} RESUMES)
              </span>
              <div className="prediction-pills">
                {analysis.datasetMatch.topCategories.map((pred) => (
                  <span key={pred.category} className="prediction-pill">
                    <strong>{pred.label}</strong>
                    <small>{pred.confidence}% match</small>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <div className="overview-grid">
        <section className="panel radar-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR RESUME AT A GLANCE</span>
              <h2>Section breakdown</h2>
            </div>
            <button
              className="icon-button"
              type="button"
              title="Scores combine deterministic ATS checks with Qwen2.5-VL evaluation."
              aria-label="About category scores"
            >
              <CircleHelp size={16} />
            </button>
          </div>
          <div className="radar-chart">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={analysis.categories} outerRadius="58%">
                <PolarGrid stroke="var(--chart-grid)" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Radar
                  name="Your resume"
                  dataKey="score"
                  stroke="#477c68"
                  fill="#8bb8a1"
                  fillOpacity={0.37}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="radar-footnote">
            <span className="radar-footnote__dot" /> Balanced scores stand out to both ATS &amp;
            recruiters.
          </div>
        </section>

        <section className="panel priority-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">TOP QWEN2.5-VL SUGGESTIONS</span>
              <h2>Highest-impact fixes</h2>
            </div>
            <span className="priority-spark">✳</span>
          </div>
          <p className="priority-intro">
            Click any issue below to inspect the quote from your resume and its rewrite.
          </p>
          <div className="priority-list">
            {topIssues.map((issue, index) => (
              <button
                key={issue.id}
                type="button"
                className="priority-item"
                onClick={() => {
                  setSelectedIssue(issue);
                  setTab("Mistakes");
                }}
              >
                <span className={`priority-number priority-number--${issue.color}`}>
                  0{index + 1}
                </span>
                <span className="priority-item__copy">
                  <strong>{issue.issue}</strong>
                  <small>{issue.section}</small>
                </span>
                <span className={`severity severity--${issue.severity.toLowerCase()}`}>
                  {issue.severity}
                </span>
                <ArrowRight className="priority-item__arrow" size={15} />
              </button>
            ))}
          </div>
          <div className="priority-footer">
            <span>
              <Heart size={14} /> {analysis.issues.length} suggestions found
            </span>
            <button
              type="button"
              className="text-link"
              onClick={() => setTab("Mistakes")}
            >
              View all suggestions <ArrowRight size={14} />
            </button>
          </div>
        </section>
      </div>

      <section className="analysis-encouragement">
        <span>
          <Sparkles size={17} />
        </span>
        <p>
          <strong>Your original file stays untouched.</strong> Review every Qwen2.5-VL rewrite and
          copy only what accurately reflects your work.
        </p>
        <button
          type="button"
          className="button button--primary button--small"
          onClick={() => setTab("Mistakes")}
        >
          Review suggestions <ArrowRight size={15} />
        </button>
      </section>

      {appliedIssues.length > 0 && (
        <div className="applied-note">
          <CheckCircle2 size={15} /> {appliedIssues.length}{" "}
          {appliedIssues.length === 1 ? "suggestion" : "suggestions"} marked as reviewed.
        </div>
      )}
    </>
  );
}

function MistakesTab({
  analysis,
  selectedIssue,
  setSelectedIssue,
  filteredIssues,
  filterColor,
  setFilterColor,
  filterSeverity,
  setFilterSeverity,
  onApplyFix,
  appliedIssues,
  previewUrl,
  previewMime,
}) {
  const safeIssues = analysis.issues;
  const issueIndex = selectedIssue
    ? Math.max(
        0,
        safeIssues.findIndex((issue) => issue.id === selectedIssue.id),
      )
    : 0;
  const showSampleMock =
    !previewUrl && analysis.extractionMethod === "sample";

  return (
    <div className="mistakes-layout">
      <section className="resume-preview-panel">
        <div className="resume-preview-panel__top">
          <div>
            <span className="eyebrow">SCANNED RESUME</span>
            <strong>{analysis.fileName}</strong>
          </div>
          <span className="eyebrow">{analysis.wordCount} words</span>
        </div>
        <div className="resume-paper-wrap">
          {showSampleMock ? (
            <MockResumePage
              analysis={analysis}
              setSelectedIssue={setSelectedIssue}
              appliedIssues={appliedIssues}
            />
          ) : (
            <ClientPdfPreview
              file={previewUrl}
              mimeType={previewMime}
              extractedText={analysis.extractedText}
            />
          )}
        </div>
        <div className="resume-preview-panel__bottom">
          <span>
            <span className="category-mark category-mark--keywords" />{" "}
            {safeIssues.length > 0
              ? `${issueIndex + 1} of ${safeIssues.length} suggestions`
              : "No issues"}
          </span>
          <div>
            <button
              type="button"
              className="icon-button"
              aria-label="Previous suggestion"
              disabled={safeIssues.length === 0}
              onClick={() =>
                setSelectedIssue(
                  safeIssues[(issueIndex - 1 + safeIssues.length) % safeIssues.length],
                )
              }
            >
              <ArrowLeft size={15} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Next suggestion"
              disabled={safeIssues.length === 0}
              onClick={() =>
                setSelectedIssue(safeIssues[(issueIndex + 1) % safeIssues.length])
              }
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      <section className="issue-workspace">
        <div className="issue-workspace__heading">
          <div>
            <span className="eyebrow">QWEN2.5-VL LINE REVIEW</span>
            <h2>Actionable suggestions</h2>
          </div>
          <span className="issue-count">{filteredIssues.length} suggestions</span>
        </div>

        <div className="issue-filters">
          <label>
            <Filter size={14} />
            <span className="sr-only">Filter by category</span>
            <select
              value={filterColor}
              onChange={(event) => setFilterColor(event.target.value)}
            >
              <option value="all">All categories</option>
              {Object.entries(colorNames).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by severity</span>
            <select
              value={filterSeverity}
              onChange={(event) => setFilterSeverity(event.target.value)}
            >
              <option value="all">All levels</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <ChevronDown size={13} />
          </label>
        </div>

        <div className="issue-list" role="listbox" aria-label="Resume suggestions">
          {filteredIssues.map((issue) => (
            <button
              key={issue.id}
              className={`issue-row ${selectedIssue?.id === issue.id ? "issue-row--selected" : ""} ${appliedIssues.includes(issue.id) ? "issue-row--applied" : ""}`}
              type="button"
              role="option"
              aria-selected={selectedIssue?.id === issue.id}
              onClick={() => setSelectedIssue(issue)}
            >
              <span className={`issue-row__mark category-mark--${issue.color}`} />
              <span className="issue-row__copy">
                <strong>{issue.issue}</strong>
                <small>{issue.section}</small>
              </span>
              {appliedIssues.includes(issue.id) ? (
                <span className="applied-tag">
                  <Check size={12} /> Reviewed
                </span>
              ) : (
                <span className={`severity severity--${issue.severity.toLowerCase()}`}>
                  {issue.severity}
                </span>
              )}
            </button>
          ))}
          {filteredIssues.length === 0 && (
            <div className="empty-filter">
              <Search size={20} />
              <strong>No matching suggestions</strong>
              <span>Clear a filter to view all feedback.</span>
            </div>
          )}
        </div>

        <IssuePopover
          issue={selectedIssue}
          applied={Boolean(selectedIssue && appliedIssues.includes(selectedIssue.id))}
          onApply={onApplyFix}
        />
      </section>
    </div>
  );
}

function MockResumePage({ analysis, setSelectedIssue, appliedIssues }) {
  return (
    <article className="mock-resume">
      <header>
        <h3>Maya Patel</h3>
        <p>Senior Software Engineer</p>
        <small>San Francisco, CA · maya.patel@email.com · linkedin.com/in/mayapatel</small>
      </header>
      <div className="mock-resume__rule" />
      <section>
        <h4>SUMMARY</h4>
        <p>
          Full-stack engineer with 7 years of experience building thoughtful, scalable products.{" "}
          <button
            type="button"
            className="resume-highlight resume-highlight--grammar"
            onClick={() => analysis.issues[1] && setSelectedIssue(analysis.issues[1])}
          >
            {appliedIssues.includes("issue-2") ? "I have" : "I has"} a passion for building great
            products.
          </button>
        </p>
      </section>
      <section>
        <h4>EXPERIENCE</h4>
        <div className="mock-resume__job">
          <strong>Product Engineer</strong>
          <span>Northstar Labs · 2021–Present</span>
        </div>
        <ul>
          <li>Led development of customer-facing products for 20k+ users.</li>
          <li>
            <button
              type="button"
              className="resume-highlight resume-highlight--keywords"
              onClick={() => analysis.issues[0] && setSelectedIssue(analysis.issues[0])}
            >
              {appliedIssues.includes("issue-1")
                ? analysis.issues[0]?.suggestion
                : analysis.issues[0]?.original}
            </button>
          </li>
        </ul>
      </section>
      <section>
        <h4>SELECTED PROJECTS</h4>
        <p>
          <button
            type="button"
            className="resume-highlight resume-highlight--improvement"
            onClick={() => analysis.issues[3] && setSelectedIssue(analysis.issues[3])}
          >
            {analysis.issues[3]?.original}
          </button>
        </p>
      </section>
      <section>
        <h4>EDUCATION</h4>
        <p>
          <button
            type="button"
            className="resume-highlight resume-highlight--formatting"
            onClick={() => analysis.issues[2] && setSelectedIssue(analysis.issues[2])}
          >
            {analysis.issues[2]?.original}
          </button>
        </p>
      </section>
      <footer>Sample preview · Upload a resume to view your own PDF or image</footer>
    </article>
  );
}

function StructureTab({ sections, addedSections, onToggleSection }) {
  const presentCount = sections.filter((section) => section.present).length;

  return (
    <div className="structure-layout">
      <section className="panel structure-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">THE STORY SHAPE</span>
            <h2>
              {presentCount >= 5
                ? "Your resume has a solid structure"
                : "A few key sections could strengthen your layout"}
            </h2>
          </div>
          <div className="structure-score">
            <CheckCircle2 size={17} />
            <strong>{`${presentCount} of ${sections.length}`}</strong>
            <span>sections present</span>
          </div>
        </div>
        <p className="section-intro">
          Standard ATS section headings help automated parsers and hiring reviewers scan your resume
          reliably.
        </p>
        <div className="structure-list">
          {sections.map((section, index) => {
            const added = addedSections.includes(section.name);
            return (
              <article
                key={section.name}
                className={`structure-row ${section.present ? "structure-row--present" : "structure-row--missing"}`}
              >
                <span className="structure-row__check">
                  {section.present ? (
                    <Check size={16} />
                  ) : (
                    <span>{String(index + 1).padStart(2, "0")}</span>
                  )}
                </span>
                <div className="structure-row__body">
                  <strong>{section.name}</strong>
                  <small>
                    {section.present
                      ? "Detected cleanly · easy for ATS to parse"
                      : section.suggestion}
                  </small>
                </div>
                {!section.present && (
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    disabled={added}
                    onClick={() => onToggleSection(section.name)}
                  >
                    {added ? "Added to checklist" : "Add to checklist"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <aside className="structure-side-note">
        <div className="structure-side-note__art">
          <span>01</span>
          <span>02</span>
          <span>03</span>
          <span>✳</span>
        </div>
        <h3>Clear headings boost ATS accuracy.</h3>
        <p>
          Automated screeners look for conventional section titles like Summary, Experience,
          Education, and Skills before scoring role fit.
        </p>
      </aside>
    </div>
  );
}

function AtsTab({ analysis, selectedKeywords, onToggleKeyword }) {
  const keywords = analysis.skills.missing;

  return (
    <div className="ats-layout">
      <section className="panel ats-check-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">ATS SYSTEMS CHECK</span>
            <h2>
              {analysis.atsScore >= 80
                ? "Your resume parses cleanly"
                : "Worth tightening a few ATS signals"}
            </h2>
          </div>
          <div className="ats-score-pill">
            <ShieldCheck size={16} /> {analysis.atsScore}
            <small>/100</small>
          </div>
        </div>
        <p className="section-intro">
          Applicant Tracking Systems check formatting, length, contact details, and role keyword
          coverage.
        </p>
        <div className="ats-checks">
          {analysis.atsChecks.map((check) => (
            <div key={check.name} className="ats-check">
              <span
                className={
                  check.passed
                    ? "ats-check__icon ats-check__icon--pass"
                    : "ats-check__icon ats-check__icon--warn"
                }
              >
                {check.passed ? <Check size={15} /> : <CircleHelp size={15} />}
              </span>
              <div>
                <strong>{check.name}</strong>
                <small>{check.detail}</small>
              </div>
              <span className="ats-check__status">
                {check.passed ? "Passed" : "Worth a look"}
              </span>
            </div>
          ))}
        </div>
      </section>

      <aside className="panel ats-keywords-panel">
        <span className="eyebrow">KEYWORDS TO CONSIDER</span>
        <h2>Missing role signals</h2>
        <p>
          These keywords appear frequently in the selected dataset category. Click any chip to
          bookmark it for your next edit.
        </p>
        <div className="keyword-chips">
          {keywords.map((word) => {
            const added = selectedKeywords.includes(word);
            return (
              <button
                key={word}
                className={`keyword-chip ${added ? "keyword-chip--added" : ""}`}
                type="button"
                onClick={() => onToggleKeyword(word)}
              >
                {word}
                <span className="keyword-chip__plus">{added ? "✓" : "+"}</span>
              </button>
            );
          })}
        </div>
        {selectedKeywords.length > 0 && (
          <p style={{ fontSize: 9, marginBottom: 8 }}>
            Bookmarked: <strong>{selectedKeywords.join(", ")}</strong>
          </p>
        )}
        <div className="keyword-note">
          <Lightbulb size={15} />
          <span>Add keywords only where they reflect projects or tools you actually used.</span>
        </div>
      </aside>
    </div>
  );
}

function SkillsTab({ analysis, selectedRole, setSelectedRole }) {
  const fit = useMemo(
    () => extractRoleFit(analysis.extractedText, selectedRole, analysis.skills.existing),
    [analysis.extractedText, analysis.skills.existing, selectedRole],
  );
  const existingSkills = fit
    ? Array.from(new Set([...analysis.skills.existing, ...fit.matchedSkills]))
    : analysis.skills.existing;
  const missingSkills = fit ? fit.missingSkills : analysis.skills.missing;

  return (
    <>
      <div className="skills-toolbar">
        <div>
          <span className="eyebrow">24-CATEGORY DATASET BENCHMARK</span>
          <h2>Skill match vs. archive (2)</h2>
          <p>Switch among all 24 categories to test how your resume fits other career tracks.</p>
        </div>
        <label className="role-select">
          <span>Dataset category</span>
          <select
            value={selectedRole}
            onChange={(event) => setSelectedRole(event.target.value)}
          >
            {datasetRoleCategories.map((role) => (
              <option key={role} value={role}>
                {formatRoleCategory(role)}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>

      <section className="skills-match">
        <div className="skills-match__score">
          {fit ? (
            <ScoreGauge score={fit.score} size={106} strokeWidth={9} compact />
          ) : (
            <span className="eyebrow">No profile</span>
          )}
        </div>
        <div>
          <span className="eyebrow">DATASET-CALIBRATED FIT</span>
          <h3>
            {fit
              ? `${fit.score}% fit for ${formatRoleCategory(selectedRole)}`
              : "Fit score unavailable"}
          </h3>
          <p>
            {fit
              ? `${fit.coverage}% of common ${formatRoleCategory(selectedRole)} skills matched across ${fit.sampleCount} resumes (avg length ${fit.avgWords} words, ${fit.metricsRate}% include metrics).`
              : "Select a dataset category to compute skill coverage."}
          </p>
        </div>
        <span className="skills-match__badge">
          <TrendingUp size={15} /> {fit?.sampleCount ?? 0} resumes
        </span>
      </section>

      <div className="skill-columns">
        <SkillColumn
          title="Detected in your resume"
          caption="Matched strengths"
          kind="existing"
          skills={existingSkills}
        />
        <SkillColumn
          title="Common in this category"
          caption="Gap opportunities"
          kind="missing"
          skills={missingSkills}
        />
        <SkillColumn
          title="Worth exploring"
          caption="Suggested by Qwen2.5-VL"
          kind="recommended"
          skills={analysis.skills.recommended}
        />
      </div>

      <p className="skills-footnote">
        <CircleHelp size={14} /> Skills and benchmarks are extracted from the 2,483 resumes in
        archive (2)/Resume/Resume.csv and evaluated with Qwen2.5-VL.
      </p>
    </>
  );
}

function SkillColumn({ title, caption, kind, skills }) {
  return (
    <section className={`skill-column skill-column--${kind}`}>
      <div>
        <span className="skill-column__kicker">{caption}</span>
        <h3>{title}</h3>
        <span className="skill-column__count">{skills.length} skills</span>
      </div>
      <div className="skill-column__chips">
        {skills.map((skill) => (
          <SkillChip key={skill} kind={kind}>
            {skill}
          </SkillChip>
        ))}
      </div>
    </section>
  );
}

function SecondaryScreen({ view, data, analysis, onUpload, onAnalysis, onReport }) {
  const [company, setCompany] = useState("Target Company");
  const [targetRole, setTargetRole] = useState(
    analysis.roleFit?.category || analysis.targetTitle || "Software Engineer",
  );
  const [coverLetter, setCoverLetter] = useState(
    `Dear Hiring Team,\n\nI am excited to apply for the ${analysis.roleFit?.category || analysis.targetTitle || "target"} role. With experience across ${analysis.skills.existing.slice(0, 4).join(", ") || "relevant technologies"}, I focus on delivering measurable results and collaborating closely with cross-functional teams.\n\nI would welcome the opportunity to bring this background to your team. Thank you for your time and consideration.\n\nSincerely,\n${analysis.candidateName || "Candidate"}`,
  );
  const [jobDescription, setJobDescription] = useState("");
  const [generatingCover, setGeneratingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const title = {
    Jobs: "Best matching career tracks.",
    Roadmap: "Your next steps, made visible.",
    Improve: "Bullet rewrites from your resume.",
    "Cover letter": "Draft a tailored cover letter.",
    "Interview prep": "Practice from your own resume.",
    Reports: "A record of your scans.",
    Analytics: "Your resume telemetry.",
    Profile: "Workspace & model settings.",
  };
  const desc = {
    Jobs: "Top matching categories detected from the 24-category Resume dataset.",
    Roadmap: "Step-by-step action plan based on your Qwen2.5-VL analysis.",
    Improve: "Compare your original resume bullet with Qwen2.5-VL rewrites.",
    "Cover letter": "Generate a grounded cover letter with Qwen2.5-VL using your scanned resume.",
    "Interview prep": "Questions generated from your resume experience and target category.",
    Reports: "Download complete PDF reports of your resume evaluations.",
    Analytics: "Breakdown of your scores and most common improvement opportunities.",
    Profile: "Configure your local profile and scanner preferences.",
  };

  async function handleGenerateCover() {
    setCoverError("");
    setGeneratingCover(true);
    try {
      const res = await generateCoverLetter({
        resumeText: analysis.extractedText,
        company,
        role: targetRole,
        jobDescription,
      });
      setCoverLetter(res.coverLetter);
    } catch (err) {
      setCoverError(
        err instanceof Error ? err.message : "Could not generate cover letter with Qwen2.5-VL.",
      );
    } finally {
      setGeneratingCover(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow={view.toUpperCase()}
        title={title[view]}
        description={desc[view]}
        action={
          view !== "Profile" ? (
            <button
              className="button button--primary"
              type="button"
              onClick={
                view === "Reports"
                  ? onReport
                  : view === "Jobs"
                    ? onAnalysis
                    : onUpload
              }
            >
              {view === "Reports" ? (
                <>
                  <ArrowDownToLine size={16} /> Download report
                </>
              ) : view === "Jobs" ? (
                <>
                  <FileText size={16} /> Open analysis
                </>
              ) : (
                <>
                  <Sparkles size={16} /> Scan resume
                </>
              )}
            </button>
          ) : undefined
        }
      />
      {view === "Jobs" && <JobsScreen analysis={analysis} onAnalysis={onAnalysis} />}
      {view === "Roadmap" && <RoadmapScreen analysis={analysis} />}
      {view === "Improve" && <ImproveScreen analysis={analysis} />}
      {view === "Cover letter" && (
        <CoverLetterScreen
          company={company}
          setCompany={setCompany}
          targetRole={targetRole}
          setTargetRole={setTargetRole}
          value={coverLetter}
          setValue={setCoverLetter}
          jobDescription={jobDescription}
          setJobDescription={setJobDescription}
          onGenerate={handleGenerateCover}
          generating={generatingCover}
          error={coverError}
        />
      )}
      {view === "Interview prep" && (
        <InterviewScreen
          analysis={analysis}
          questionIndex={questionIndex}
          setQuestionIndex={setQuestionIndex}
          showAnswer={showAnswer}
          setShowAnswer={setShowAnswer}
        />
      )}
      {view === "Reports" && (
        <ReportsScreen
          data={data}
          analysis={analysis}
          onReport={onReport}
          onAnalysis={onAnalysis}
        />
      )}
      {view === "Analytics" && <AnalyticsScreen data={data} analysis={analysis} />}
      {view === "Profile" && <ProfileScreen />}
    </>
  );
}

function JobsScreen({ analysis, onAnalysis }) {
  const preds = analysis.datasetMatch?.topCategories ?? [
    {
      category: "INFORMATION-TECHNOLOGY",
      label: analysis.roleFit?.category || "Information Technology",
      confidence: analysis.roleFit?.score || 78,
      matchedTerms: analysis.skills.existing.slice(0, 3),
    },
  ];
  const logos = ["northstar", "fieldnote", "thread"];

  return (
    <>
      <div className="jobs-toolbar">
        <span>Top dataset category matches for {analysis.fileName}</span>
        <span className="eyebrow">24 categories scanned</span>
      </div>
      <div className="jobs-list">
        {preds.map((pred, idx) => (
          <article key={pred.category} className="job-card">
            <div className={`job-logo job-logo--${logos[idx % logos.length]}`}>
              {pred.label.slice(0, 1)}
            </div>
            <div className="job-card__main">
              <div className="job-card__title">
                <h2>{pred.label}</h2>
                <span>Dataset category: {pred.category}</span>
              </div>
              <p>
                <strong>Matched signals:</strong> Your resume aligns strongly with keywords and
                competencies found in {pred.label} resumes from archive (2).
              </p>
              <div className="job-skill-row">
                <span>Matched</span>
                {(pred.matchedTerms.length > 0
                  ? pred.matchedTerms
                  : analysis.skills.existing.slice(0, 3)
                ).map((skill) => (
                  <span key={skill} className="job-skill job-skill--good">
                    <Check size={11} />
                    {skill}
                  </span>
                ))}
                {analysis.skills.missing[0] && (
                  <span className="job-skill job-skill--missing">
                    + {analysis.skills.missing[0]}
                  </span>
                )}
              </div>
              <div className="job-card__actions">
                <button
                  type="button"
                  className="button button--primary button--small"
                  onClick={onAnalysis}
                >
                  See detailed skill fit <ArrowRight size={14} />
                </button>
              </div>
            </div>
            <div className="job-match">
              <strong>{pred.confidence}%</strong>
              <span>confidence</span>
              <small>TF-IDF &amp; skill overlap</small>
            </div>
          </article>
        ))}
      </div>
      <p className="jobs-disclaimer">
        <CircleHelp size={14} /> Category matches are calculated directly from the 2,483 labeled
        resumes in archive (2).
      </p>
    </>
  );
}

function RoadmapScreen({ analysis }) {
  const [role, setRole] = useState(
    analysis.roleFit?.category || analysis.targetTitle || "Target Role",
  );
  const topMissing = analysis.skills.missing.slice(0, 3).join(", ") || "key role keywords";
  const topIssue = analysis.issues[0]?.issue || "Add measurable metrics to recent bullets";

  return (
    <>
      <div className="roadmap-toolbar">
        <div className="roadmap-role">
          <span className="role-icon">
            <Target size={17} />
          </span>
          <div>
            <small>TARGET TRACK</small>
            <strong>{role}</strong>
          </div>
        </div>
        <label className="role-select">
          <span>Switch category</span>
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            {datasetRoleCategories.map((cat) => (
              <option key={cat} value={formatRoleCategory(cat)}>
                {formatRoleCategory(cat)}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>

      <section className="panel roadmap-panel">
        <div className="roadmap-panel__intro">
          <span className="eyebrow">PERSONALIZED ROADMAP</span>
          <h2>Next milestones for {analysis.fileName}</h2>
          <p>Prioritized directly from your Qwen2.5-VL review and missing dataset skills.</p>
          <div className="roadmap-progress">
            <span>
              <i />
            </span>
            <small>Step 1 of 5 in progress</small>
          </div>
        </div>
        <RoadmapPath
          steps={[
            {
              title: topIssue,
              detail:
                analysis.issues[0]?.suggestion ||
                "Quantify impact in your most recent experience bullet.",
              state: "current",
            },
            {
              title: `Incorporate missing ${role} skills`,
              detail: `Consider adding verified experience with: ${topMissing}.`,
              state: "later",
            },
            {
              title: "Verify ATS section completeness",
              detail: "Ensure Contact, Summary, Experience, Education, and Skills headings are clear.",
              state: "later",
            },
            {
              title: "Generate a tailored cover letter",
              detail: "Use the Cover letter tab with Qwen2.5-VL for each target application.",
              state: "later",
            },
            {
              title: "Rehearse role-specific interview Q&A",
              detail: "Review the Qwen-generated questions in Interview prep.",
              state: "later",
            },
          ]}
        />
      </section>
    </>
  );
}

function ImproveScreen({ analysis }) {
  const [version, setVersion] = useState("ATS-friendly");
  const [copied, setCopied] = useState(false);

  const bundle = analysis.rewrite ?? {
    before:
      analysis.issues[0]?.original ||
      "Built and maintained services for the product team.",
    ats:
      analysis.issues[0]?.suggestion ||
      "Built and maintained scalable services, improving reliability and delivery speed by 30%.",
    modern:
      "Delivered production features and measurable system improvements across cross-functional releases.",
    impact:
      "Led key technical deliverables that improved reliability to 99.9% and reduced manual effort by 35%.",
  };

  const after =
    version === "ATS-friendly"
      ? bundle.ats
      : version === "Modern"
        ? bundle.modern
        : bundle.impact;

  async function copyRewrite() {
    await navigator.clipboard.writeText(after);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <>
      <div className="version-switcher" role="group" aria-label="Rewrite style">
        {["ATS-friendly", "Modern", "Metrics Impact"].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setVersion(option)}
            className={
              version === option ? "version-option version-option--active" : "version-option"
            }
          >
            {option}
          </button>
        ))}
      </div>

      <section className="rewrite-context">
        <span>
          <WandSparkles size={17} />
        </span>
        <div>
          <strong>Qwen2.5-VL rewrite from {analysis.fileName}</strong>
          <p>
            Grounded in your actual resume bullet—adjust numbers and details to match your exact
            outcomes.
          </p>
        </div>
      </section>

      <DiffViewer before={bundle.before} after={after} />

      <div className="rewrite-actions">
        <button
          type="button"
          className="button button--secondary"
          onClick={copyRewrite}
        >
          <Copy size={15} /> {copied ? "Copied rewrite" : "Copy rewrite"}
        </button>
      </div>
    </>
  );
}

function CoverLetterScreen({
  company,
  setCompany,
  targetRole,
  setTargetRole,
  value,
  setValue,
  jobDescription,
  setJobDescription,
  onGenerate,
  generating,
  error,
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="cover-letter-layout">
      <section className="panel cover-inputs">
        <span className="eyebrow">POWERED BY QWEN2.5-VL</span>
        <h2>Tell us about the role</h2>
        <label className="form-field">
          <span>Company</span>
          <input
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            placeholder="Company name"
          />
        </label>
        <label className="form-field">
          <span>Role</span>
          <input
            value={targetRole}
            onChange={(event) => setTargetRole(event.target.value)}
            placeholder="Job title"
          />
        </label>
        <label className="form-field">
          <span>Job description (optional)</span>
          <textarea
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder="Paste the job description to tailor your cover letter with Qwen2.5-VL…"
            rows={7}
          />
        </label>
        {error && (
          <p className="upload-error" role="alert">
            <CircleHelp size={15} />
            {error}
          </p>
        )}
        <button
          className="button button--primary"
          type="button"
          disabled={generating}
          onClick={onGenerate}
        >
          <Sparkles size={15} />{" "}
          {generating ? "Generating with Qwen2.5-VL…" : "Generate with Qwen2.5-VL"}
        </button>
      </section>

      <section className="cover-output">
        <div className="cover-output__top">
          <div>
            <span className="eyebrow">TAILORED DRAFT</span>
            <span className="editable-note">
              <PenLine size={12} /> Click to edit
            </span>
          </div>
          <div>
            <button
              type="button"
              className="icon-button"
              title="Copy letter"
              aria-label="Copy letter"
              onClick={async () => {
                await navigator.clipboard.writeText(value);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <button
              type="button"
              className="icon-button"
              title="Download letter"
              aria-label="Download letter"
              onClick={() => downloadText(value, "cover-letter.txt")}
            >
              <ArrowDownToLine size={16} />
            </button>
          </div>
        </div>
        <textarea
          className="cover-editor"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label="Editable cover letter draft"
        />
      </section>
    </div>
  );
}

function InterviewScreen({
  analysis,
  questionIndex,
  setQuestionIndex,
  showAnswer,
  setShowAnswer,
}) {
  const questionList =
    analysis.interviewQuestions && analysis.interviewQuestions.length > 0
      ? analysis.interviewQuestions
      : defaultQuestions;
  const safeIndex = questionIndex % questionList.length;
  const question = questionList[safeIndex];
  const categories = Array.from(new Set(questionList.map((q) => q.category)));

  return (
    <>
      <div className="interview-toolbar">
        <div className="category-tabs">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => {
                const index = questionList.findIndex((item) => item.category === category);
                if (index >= 0) {
                  setQuestionIndex(index);
                  setShowAnswer(false);
                }
              }}
              className={
                question.category === category
                  ? "category-tab category-tab--active"
                  : "category-tab"
              }
            >
              {category}
            </button>
          ))}
        </div>
        <span className="question-counter">
          {safeIndex + 1} of {questionList.length}
        </span>
      </div>

      <section className="flashcard">
        <span className="flashcard__ornament" aria-hidden="true">
          “
        </span>
        <span className="eyebrow">
          {question.category.toUpperCase()} QUESTION · {analysis.fileName}
        </span>
        <h2>{question.question}</h2>
        <p>Practice answering aloud using concrete projects and outcomes from your resume.</p>
        {showAnswer ? (
          <div className="answer-panel">
            <span className="answer-panel__label">
              <Sparkles size={14} /> Suggested talking points
            </span>
            <p>{question.answer}</p>
            <small>Personalize with specific metrics from your work history.</small>
          </div>
        ) : (
          <button
            className="button button--primary"
            type="button"
            onClick={() => setShowAnswer(true)}
          >
            <Lightbulb size={16} /> Show suggested answer
          </button>
        )}
        <div className="flashcard__nav">
          <button
            type="button"
            className="button button--quiet button--small"
            onClick={() => {
              setQuestionIndex((safeIndex - 1 + questionList.length) % questionList.length);
              setShowAnswer(false);
            }}
          >
            <ArrowLeft size={14} /> Previous
          </button>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => {
              setQuestionIndex((safeIndex + 1) % questionList.length);
              setShowAnswer(false);
            }}
          >
            Next question <ArrowRight size={14} />
          </button>
        </div>
      </section>
    </>
  );
}

function ReportsScreen({ data, analysis, onReport, onAnalysis }) {
  return (
    <>
      <section className="panel reports-preview">
        <div className="report-cover">
          <div className="report-cover__logo">
            <span className="brand-mark">
              <span />
              <span />
              <span />
            </span>{" "}
            resumelens
          </div>
          <span className="eyebrow">ATS REVIEW REPORT</span>
          <strong>
            Resume
            <br />
            Analysis Report
          </strong>
          <span className="report-cover__date">{analysis.modelUsed}</span>
          <div className="report-cover__score">
            {analysis.score}
            <span>/100</span>
          </div>
          <div className="report-cover__lines">
            <i />
            <i />
            <i />
          </div>
        </div>

        <div className="reports-preview__copy">
          <span className="eyebrow">LATEST REPORT</span>
          <h2>{analysis.fileName}</h2>
          <p>{analysis.summaryFeedback}</p>
          <div className="report-meta">
            <span>
              <FileText size={15} /> {analysis.roleFit?.category || "General"}
            </span>
            <span>
              <Clock3 size={14} /> {analysis.analyzedAt}
            </span>
          </div>
          <div className="report-actions">
            <button type="button" className="button button--primary" onClick={onReport}>
              <ArrowDownToLine size={16} /> Download PDF report
            </button>
            <button type="button" className="button button--secondary" onClick={onAnalysis}>
              Open analysis
            </button>
          </div>
        </div>
      </section>

      <section className="reports-history">
        <div className="section-heading">
          <div>
            <span className="eyebrow">SCAN HISTORY</span>
            <h2>Evaluated resumes</h2>
          </div>
        </div>
        {data.resumes.map((resume) => (
          <div key={resume.id} className="report-row">
            <span className="report-row__icon">
              <FileText size={17} />
            </span>
            <div>
              <strong>{resume.name}</strong>
              <small>
                {resume.updatedAt} · {resume.role}
              </small>
            </div>
            <span className="report-row__score">
              {resume.score}
              <small>/100</small>
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label={`Download ${resume.name} report`}
              onClick={onReport}
            >
              <ArrowDownToLine size={16} />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}

function AnalyticsScreen({ data, analysis }) {
  const issueCounts = useMemo(() => {
    const counts = { improvement: 0, keywords: 0, grammar: 0, formatting: 0 };
    for (const issue of analysis.issues) {
      if (issue.color in counts) counts[issue.color] += 1;
    }
    const maxCount = Math.max(1, ...Object.values(counts));
    return [
      { label: "Impact & improvements", count: counts.improvement, color: "green", max: maxCount },
      { label: "Role keywords", count: counts.keywords, color: "blue", max: maxCount },
      { label: "Grammar & clarity", count: counts.grammar, color: "red", max: maxCount },
      { label: "Formatting", count: counts.formatting, color: "yellow", max: maxCount },
    ];
  }, [analysis.issues]);

  return (
    <>
      <div className="analytics-kpis">
        <section>
          <span className="eyebrow">RESUME SCORE</span>
          <strong>
            {analysis.score} <small>/100</small>
          </strong>
          <span className="kpi-positive">
            <TrendingUp size={13} /> {analysis.scoreLabel}
          </span>
        </section>
        <section>
          <span className="eyebrow">ATS READABILITY</span>
          <strong>
            {analysis.atsScore} <small>/100</small>
          </strong>
          <span className="kpi-positive">
            <ShieldCheck size={13} /> {analysis.atsChecks.filter((c) => c.passed).length} of{" "}
            {analysis.atsChecks.length} checks passed
          </span>
        </section>
        <section>
          <span className="eyebrow">DETECTED SKILLS</span>
          <strong>{analysis.skills.existing.length}</strong>
          <span className="kpi-positive">
            <Sparkles size={13} /> Matched for {analysis.roleFit?.category || "role"}
          </span>
        </section>
      </div>

      <div className="analytics-grid">
        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">SCORE PROGRESSION</span>
              <h2>Scan trajectory</h2>
            </div>
            <span className="analytics-period">Recent scans</span>
          </div>
          <div className="chart-wrap chart-wrap--analytics">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.weeklyScores}
                margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="var(--chart-grid)"
                />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                />
                <YAxis
                  domain={[30, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted)", fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid var(--line)",
                    background: "var(--panel)",
                    color: "var(--ink)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="Resume score"
                  stroke="#477c68"
                  fill="#8bb8a1"
                  fillOpacity={0.18}
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="ats"
                  name="ATS score"
                  stroke="#d79873"
                  fill="#d79873"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel common-issues-panel">
          <span className="eyebrow">CURRENT SCAN BREAKDOWN</span>
          <h2>Issue categories</h2>
          {issueCounts.map((item) => (
            <div key={item.label} className="common-issue">
              <div>
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
              <span className={`common-issue__bar common-issue__bar--${item.color}`}>
                <i style={{ width: `${(item.count / item.max) * 100}%` }} />
              </span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}

function ProfileScreen() {
  const [saved, setSaved] = useState(false);

  return (
    <div className="settings-layout">
      <section className="panel settings-panel">
        <span className="eyebrow">LOCAL MODEL &amp; PROFILE</span>
        <h2>Workspace configuration</h2>
        <div className="profile-avatar-row">
          <div className="avatar avatar--profile">RL</div>
          <div>
            <strong>ResumeLens Local</strong>
            <small>Model: qwen2.5vl:3b · Dataset: archive (2) (2,483 resumes)</small>
          </div>
        </div>
        <div className="settings-fields">
          <label className="form-field">
            <span>Ollama Model</span>
            <input defaultValue="qwen2.5vl:3b" readOnly />
          </label>
          <label className="form-field">
            <span>Ollama Endpoint</span>
            <input defaultValue="http://127.0.0.1:11434" readOnly />
          </label>
          <label className="form-field">
            <span>Dataset Categories</span>
            <input defaultValue="24 career tracks (incl. Apparel, IT, Finance)" readOnly />
          </label>
          <label className="form-field">
            <span>Vision OCR Mode</span>
            <input defaultValue="Auto-enabled for scanned PDFs & images" readOnly />
          </label>
        </div>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            setSaved(true);
            window.setTimeout(() => setSaved(false), 2000);
          }}
        >
          {saved ? (
            <>
              <Check size={15} /> Preferences noted
            </>
          ) : (
            "Save preferences"
          )}
        </button>
      </section>

      <aside className="panel preferences-panel">
        <span className="eyebrow">SCANNER OPTIONS</span>
        <h2>Pipeline settings</h2>
        <PreferenceToggle
          title="Auto-detect role category"
          detail="Use TF-IDF classifier over all 24 dataset categories when set to Auto."
        />
        <PreferenceToggle
          title="Qwen2.5-VL Vision OCR fallback"
          detail="Automatically read scanned PDFs or PNG/JPG resumes using vision."
        />
        <div className="privacy-callout">
          <LockKeyhole size={18} />
          <div>
            <strong>Your documents stay private.</strong>
            <p>
              All resume parsing, dataset matching, and Qwen2.5-VL inference run locally on your
              machine.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function PreferenceToggle({ title, detail }) {
  const [enabled, setEnabled] = useState(true);
  return (
    <div className="preference-row">
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label={title}
        className={`toggle ${enabled ? "toggle--on" : ""}`}
        onClick={() => setEnabled(!enabled)}
      >
        <span />
      </button>
    </div>
  );
}

function downloadText(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
