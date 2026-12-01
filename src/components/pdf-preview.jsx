"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export function PdfPreview({ file, mimeType = "", extractedText = "" }) {
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [error, setError] = useState(false);

  const isImage = mimeType.startsWith("image/");
  const isPdf = !isImage && (mimeType === "application/pdf" || Boolean(file));

  if (isImage && file) {
    return (
      <div className="pdf-viewer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={file}
          alt="Uploaded resume preview"
          className="resume-image-preview"
        />
      </div>
    );
  }

  if (!isPdf || !file) {
    return (
      <article className="mock-resume mock-resume--text">
        <header>
          <h3>Extracted Resume Text</h3>
          <small>Scanned &amp; parsed for Qwen2.5-VL analysis</small>
        </header>
        <div className="mock-resume__rule" />
        <p className="extracted-text-preview">
          {extractedText || "No preview text available."}
        </p>
      </article>
    );
  }

  return (
    <div className="pdf-viewer">
      {error ? (
        <div className="pdf-viewer__message">
          <strong>We couldn’t preview this PDF.</strong>
          <span>Your Qwen2.5-VL analysis is still ready to view.</span>
        </div>
      ) : (
        <Document
          file={file}
          onLoadSuccess={({ numPages }) => {
            setPageCount(numPages);
            setPageNumber(1);
            setError(false);
          }}
          onLoadError={() => setError(true)}
          loading={<div className="pdf-viewer__message">Opening your resume…</div>}
          error={<div className="pdf-viewer__message">We couldn’t open this PDF.</div>}
        >
          <Page
            pageNumber={pageNumber}
            width={390}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            loading={<div className="pdf-viewer__message">Getting the page ready…</div>}
          />
        </Document>
      )}
      {!error && pageCount > 0 && (
        <div className="pdf-viewer__pager">
          <button
            type="button"
            className="icon-button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
            aria-label="Previous PDF page"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="pdf-viewer__count">
            Page {pageNumber} of {pageCount}
          </span>
          <button
            type="button"
            className="icon-button"
            disabled={pageNumber >= pageCount}
            onClick={() => setPageNumber((p) => Math.min(pageCount, p + 1))}
            aria-label="Next PDF page"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
