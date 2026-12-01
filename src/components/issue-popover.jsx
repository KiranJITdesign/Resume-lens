"use client";

import { Check, Copy, WandSparkles } from "lucide-react";
import { useState } from "react";

export function IssuePopover({ issue, applied = false, onApply }) {
  const [copied, setCopied] = useState(false);

  if (!issue) {
    return (
      <article className="issue-detail" aria-live="polite">
        <p className="issue-detail__reason">Select a suggestion to view details and rewrites.</p>
      </article>
    );
  }

  async function copySuggestion() {
    await navigator.clipboard.writeText(issue.suggestion);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article className="issue-detail" aria-live="polite">
      <div className="issue-detail__topline">
        <span className={`category-mark category-mark--${issue.color}`} />
        <span className="eyebrow">{issue.section}</span>
        <span className={`severity severity--${issue.severity.toLowerCase()}`}>
          {issue.severity}
        </span>
      </div>
      <h3>{issue.issue}</h3>
      <div className="issue-detail__field">
        <span className="field-label">Resume check</span>
        <p className="original-line">“{issue.original}”</p>
      </div>
      <p className="issue-detail__reason">{issue.reason}</p>
      <div className="suggestion-box">
        <span className="field-label">
          <WandSparkles size={14} /> A suggested next step
        </span>
        <p>{issue.suggestion}</p>
      </div>
      <div className="issue-detail__actions">
        <button
          className="button button--primary button--small"
          type="button"
          disabled={applied}
          onClick={() => onApply?.(issue)}
        >
          <Check size={15} /> {applied ? "Reviewed" : "Mark reviewed"}
        </button>
        <button
          className="button button--quiet button--small"
          type="button"
          onClick={copySuggestion}
        >
          <Copy size={15} /> {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </article>
  );
}
