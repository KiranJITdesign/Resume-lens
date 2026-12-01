"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, FileText, Heart, LockKeyhole, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export default function WelcomePage() {
  return (
    <main className="public-site welcome-page">
      <header className="public-header">
        <Link className="public-brand" href="/">
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span>
            resume<span>lens</span>
          </span>
        </Link>
        <nav>
          <ThemeToggle />
          <Link href="/auth?mode=login">Sign in</Link>
          <Link className="button button--primary button--small" href="/auth">
            Get started <ArrowRight size={14} />
          </Link>
        </nav>
      </header>

      <section className="welcome-hero">
        <div className="welcome-hero__copy">
          <span className="public-eyebrow">
            <Sparkles size={14} /> LOCAL QWEN2.5-VL · 24 DATASET CATEGORIES
          </span>
          <h1>
            A kinder lens on your <em>next chapter.</em>
          </h1>
          <p>
            Scan any PDF or image resume locally with Qwen2.5-VL and benchmark it against
            2,483 real resumes across 24 career categories.
          </p>
          <div className="welcome-hero__actions">
            <Link className="button button--primary" href="/">
              Scan my resume <ArrowRight size={16} />
            </Link>
            <Link className="welcome-hero__demo" href="/auth">
              Create profile <span>↗</span>
            </Link>
          </div>
          <div className="welcome-trust">
            <span>
              <LockKeyhole size={14} /> 100% local &amp; private
            </span>
            <span>
              <Heart size={14} /> Actionable ATS insights
            </span>
          </div>
        </div>

        <div className="scan-scene" aria-label="Illustration of a resume being scanned">
          <div className="scan-scene__orbit scan-scene__orbit--one" />
          <div className="scan-scene__orbit scan-scene__orbit--two" />
          <motion.div
            className="scan-resume"
            initial={{ y: 9, rotate: 3 }}
            animate={{ y: [9, -3, 9], rotate: [3, 1, 3] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="scan-resume__head">
              <span className="scan-resume__avatar">RL</span>
              <div>
                <i />
                <i />
              </div>
              <span className="scan-resume__tiny-icon">
                <FileText size={14} />
              </span>
            </div>
            <div className="scan-resume__section">
              <b>EXPERIENCE</b>
              <i className="scan-line scan-line--wide" />
              <i className="scan-line scan-line--medium" />
              <i className="scan-line scan-line--highlight scan-line--blue" />
              <i className="scan-line scan-line--short" />
              <i className="scan-line scan-line--highlight scan-line--green" />
            </div>
            <div className="scan-resume__section">
              <b>SKILLS</b>
              <span className="scan-skill">React</span>
              <span className="scan-skill">Python</span>
              <span className="scan-skill">SQL</span>
            </div>
            <motion.div
              className="scan-beam"
              animate={{ y: [25, 245, 25] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </motion.div>
          <motion.div
            className="scan-callout scan-callout--one"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3.2, repeat: Infinity }}
          >
            <span className="category-mark category-mark--grammar" />
            <span>Polished writing</span>
            <Check size={13} />
          </motion.div>
          <motion.div
            className="scan-callout scan-callout--two"
            animate={{ y: [0, 4, 0] }}
            transition={{ duration: 3.8, repeat: Infinity }}
          >
            <span className="category-mark category-mark--keywords" />
            <span>Skills matched to dataset</span>
            <Sparkles size={13} />
          </motion.div>
          <span className="scan-scene__spark scan-scene__spark--one">✳</span>
          <span className="scan-scene__spark scan-scene__spark--two">✦</span>
        </div>
      </section>

      <section className="how-section">
        <div className="public-section-heading">
          <span className="public-eyebrow">THREE SIMPLE STEPS</span>
          <h2>Scan, benchmark, and improve.</h2>
          <p>Powered locally by Ollama Qwen2.5-VL and the 24-category Resume dataset.</p>
        </div>
        <div className="how-steps">
          <article>
            <span className="how-step__number">01</span>
            <div className="how-step__icon">
              <FileText size={19} />
            </div>
            <h3>Upload any resume</h3>
            <p>Drop a text PDF, scanned PDF, or PNG/JPG image. Vision OCR reads even image resumes.</p>
          </article>
          <article>
            <span className="how-step__number">02</span>
            <div className="how-step__icon how-step__icon--coral">
              <Sparkles size={19} />
            </div>
            <h3>Qwen2.5-VL + Dataset scan</h3>
            <p>Scores ATS readiness, detects your best matching career category, and flags skill gaps.</p>
          </article>
          <article>
            <span className="how-step__number">03</span>
            <div className="how-step__icon how-step__icon--blue">
              <ArrowRight size={19} />
            </div>
            <h3>Apply targeted fixes</h3>
            <p>Review line-by-line suggestions, AI bullet rewrites, cover letters, and interview prep.</p>
          </article>
        </div>
        <div className="welcome-bottom-cta">
          <div>
            <span className="public-eyebrow">READY WHEN YOU ARE</span>
            <h2>Start scanning your resume locally.</h2>
          </div>
          <Link className="button button--primary" href="/">
            Open scanner <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="public-footer">
        <Link className="public-brand" href="/">
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span>
            resume<span>lens</span>
          </span>
        </Link>
        <span>Your resume stays on your machine. Always.</span>
        <Link href="/auth?mode=login">Sign in</Link>
      </footer>
    </main>
  );
}
