# ResumeLens — ATS Resume Scanner (Qwen2.5-VL + 24-Category Dataset)

An ATS Resume Scanner & Analyzer built with Next.js App Router, React, Tailwind CSS, Recharts, React-PDF, local **Ollama `qwen2.5vl:3b`**, and a **2,483-resume, 24-category dataset** (`archive (2)`).

## Quick Start (Windows)

1. Ensure [Ollama](https://ollama.com/) is installed and `qwen2.5vl:3b` is pulled:
   ```bash
   ollama pull qwen2.5vl:3b
   ```
2. Double-click `start-app.bat` (or run in PowerShell):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\start-app.ps1
   ```
   Or start manually:
   ```bash
   ollama serve
   npm install
   npm run dev
   ```
3. Open [http://localhost:3000](http://localhost:3000).

## Features

- **Text & Vision Resume Scanning (`qwen2.5vl:3b`)**: Upload text-based PDFs, scanned image PDFs (automatic Vision OCR), PNG/JPG/WEBP resume images, or TXT resumes.
- **24-Category Dataset Benchmarking (`archive (2)/Resume/Resume.csv`)**: Automatically classifies resumes across all 24 job categories (`ACCOUNTANT`, `APPAREL`, `ENGINEERING`, `INFORMATION-TECHNOLOGY`, etc.) using TF-IDF & extracted skill profiles from 2,483 resumes, and lets you test real dataset samples in one click.
- **ATS & Line-by-Line Review**: Scores Structure, Readability, Experience, Projects, Skills, and ATS compatibility; highlights line-specific improvements and rewrites.
- **Qwen2.5-VL Career Tools**: Tailored bullet rewrites (`Improve`), grounded Cover Letter generator, resume-specific Interview Prep, PDF report export, and interactive `Ask ResumeLens` chat.

## Regenerating the Dataset Index

```bash
python scripts/build_dataset_index.py --csv "C:\Users\soudr\Downloads\archive (2)\Resume\Resume.csv"
```

## API Routes

- `GET /api/health` — Live Ollama `qwen2.5vl:3b` & dataset status
- `GET /api/dataset` — 24 category benchmarks and sample resumes
- `POST /api/analyze` — Multimodal / text resume scanning & Qwen2.5-VL analysis
- `POST /api/chat` — Resume-grounded Qwen2.5-VL Q&A
- `POST /api/cover-letter` — Resume-grounded Qwen2.5-VL cover letter generation

## Verification Commands

```bash
npm run lint
npm run build
```
