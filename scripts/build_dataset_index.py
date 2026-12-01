import argparse
import csv
import html as html_lib
import json
import math
import re
import statistics
from collections import Counter, defaultdict
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CSV = Path(r"C:\Users\soudr\Downloads\archive (2)\Resume\Resume.csv")
EXISTING_FIT_JSON = ROOT / "src" / "lib" / "job-fit-profiles.json"
OUTPUT_JSON = ROOT / "src" / "lib" / "dataset-profiles.json"

STOP_SKILLS = {
    "skills", "highlights", "summary", "experience", "education", "accomplishments",
    "core qualifications", "qualifications", "professional summary", "work history",
    "company", "company name", "city", "state", "city state", "name", "current",
    "present", "various", "including", "related", "general", "other", "all", "new",
    "good", "strong", "excellent", "ability", "able", "work", "working", "years",
    "year", "month", "months", "day", "days", "high", "low", "level", "area",
    "areas", "multiple", "several", "using", "used", "well", "also", "etc",
    "ca", "ny", "tx", "fl", "il", "us", "usa", "inc", "llc", "na", "n/a",
    "word", "access", "outlook", "policies", "procedures", "processes", "meetings",
    "documentation", "information", "services", "service", "management", "system",
    "systems", "support", "business", "team", "staff", "customers", "customer",
    "clients", "client", "office", "computer", "software", "data", "reports",
    "training", "development", "operations", "program", "programs", "projects",
    "project", "analysis", "control", "planning", "quality", "safety",
}

TAG_RE = re.compile(r"<[^>]+>")
METRICS_RE = re.compile(
    r"(?:\b\d+(?:\.\d+)?\s*(?:%|percent|k\b|m\b|million|billion|users|customers|clients|hours|years|\+|x\b)|"
    r"\$\s*\d[\d,]*(?:\.\d+)?)",
    re.I,
)


def clean_text(raw: str) -> str:
    text = html_lib.unescape(raw or "")
    text = re.sub(r"\bCompany Name\b", " ", text, flags=re.I)
    text = re.sub(r"\bCity\s*,\s*State\b", " ", text, flags=re.I)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def normalize_skill(skill: str) -> str:
    cleaned = re.sub(r"[^a-z0-9+#./-]+", " ", skill.lower()).strip()
    return re.sub(r"\s+", " ", cleaned)


ACRONYMS = {
    "sql", "aws", "gcp", "azure", "api", "apis", "ci", "cd", "ci/cd", "erp", "crm",
    "sap", "cad", "cam", "hr", "it", "bpo", "qa", "ui", "ux", "seo", "sem", "kpi",
    "kpis", "roi", "p&l", "cpa", "cfa", "pmp", "rn", "bsn", "lpn", "ehr", "emr",
    "hipaa", "osha", "hvac", "cnc", "plc", "pos", "pr", "b2b", "b2c", "saas",
    "html", "css", "php", "xml", "json", "tcp/ip", "lan", "wan", "dns", "vpn",
    "etl", "bi", "ml", "ai", "nlp", "llm", "gaap", "ifrs", "tax", "c++", "c#",
}

HEADING_PREFIX_RE = re.compile(
    r"^(?:core\s+qualifications|technical\s+skills|key\s+skills|skills|highlights|"
    r"qualifications|summary|accomplishments|experience)\s*[:\-–]?\s*",
    re.I,
)


def format_skill_label(raw: str) -> str:
    cleaned = HEADING_PREFIX_RE.sub("", raw).strip(" .:-()[]{}\"'").strip()
    words = cleaned.split()
    out = []
    for w in words:
        lw = w.lower()
        if lw in ACRONYMS:
            out.append(lw.upper())
        elif any(c.isupper() for c in w[1:]) or "." in w or "+" in w or "#" in w:
            out.append(w)
        else:
            out.append(w.capitalize())
    return " ".join(out)


def extract_html_skills(resume_html: str) -> list[str]:
    if not resume_html:
        return []
    found = []
    blocks = re.findall(
        r'id="SECTION_(?:SKLL|HILT)\d+"[^>]*>(.*?)</div>\s*</div>\s*</div>',
        resume_html,
        flags=re.S | re.I,
    )
    for block in blocks:
        plain = html_lib.unescape(TAG_RE.sub(" ", block))
        plain = re.sub(r"\s+", " ", plain).strip()
        for piece in re.split(r"[,•·|;\n/]+", plain):
            token = HEADING_PREFIX_RE.sub("", piece).strip(" .:-()[]{}\"'").strip()
            norm = normalize_skill(token)
            if not norm or norm in STOP_SKILLS:
                continue
            if len(norm) < 2 or len(token) > 34:
                continue
            if len(norm.split()) > 3:
                continue
            if norm.isdigit():
                continue
            found.append(token)
    return found


def extract_title(resume_html: str, resume_str: str) -> str:
    if resume_html:
        m = re.search(r'id="[^"]*LNAM\d+"[^>]*>(.*?)</span>', resume_html, flags=re.S | re.I)
        if m:
            title = re.sub(r"\s+", " ", html_lib.unescape(TAG_RE.sub(" ", m.group(1)))).strip()
            if 2 <= len(title) <= 70:
                return title
    for line in (resume_str or "").splitlines():
        s = line.strip()
        if 3 <= len(s) <= 70:
            return s
    return "Candidate Resume"


def main() -> None:
    parser = argparse.ArgumentParser(description="Build ATS dataset index from Resume.csv")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Path to Resume.csv")
    parser.add_argument("--out", type=Path, default=OUTPUT_JSON, help="Output JSON path")
    args = parser.parse_args()

    if not args.csv.exists():
        raise FileNotFoundError(f"Dataset CSV not found: {args.csv}")

    existing_profiles = {}
    if EXISTING_FIT_JSON.exists():
        existing_data = json.loads(EXISTING_FIT_JSON.read_text(encoding="utf-8"))
        existing_profiles = existing_data.get("profiles", {})

    rows_by_cat: dict[str, list[dict]] = defaultdict(list)
    with args.csv.open(encoding="utf-8", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            cat = (row.get("Category") or "").strip().upper()
            raw_str = (row.get("Resume_str") or "").strip()
            raw_html = row.get("Resume_html") or ""
            rid = (row.get("ID") or "").strip()
            if not cat or not raw_str:
                continue
            cleaned = clean_text(raw_str)
            words = len(cleaned.split())
            if words < 25:
                continue
            rows_by_cat[cat].append({
                "id": rid,
                "text": cleaned,
                "html": raw_html,
                "words": words,
                "has_metrics": bool(METRICS_RE.search(cleaned)),
                "title": extract_title(raw_html, raw_str),
                "skills": extract_html_skills(raw_html),
            })

    categories = sorted(rows_by_cat.keys())
    category_docs = [" ".join(item["text"] for item in rows_by_cat[cat]) for cat in categories]

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=8000,
        stop_words="english",
        token_pattern=r"(?u)\b[a-zA-Z][a-zA-Z0-9+#.-]{1,28}\b",
        max_df=0.78,
        min_df=1,
        sublinear_tf=True,
    )
    tfidf_matrix = vectorizer.fit_transform(category_docs)
    feature_names = vectorizer.get_feature_names_out()

    profiles = {}
    total_rows = 0

    for idx, cat in enumerate(categories):
        items = rows_by_cat[cat]
        total_rows += len(items)
        word_counts = sorted(item["words"] for item in items)
        n = len(word_counts)

        # Skill frequency from HTML skill/highlight blocks
        skill_counter: Counter[str] = Counter()
        canonical_casing: dict[str, Counter[str]] = defaultdict(Counter)
        sec_counts: Counter[str] = Counter()

        for item in items:
            seen_in_doc = set()
            for raw_skill in item["skills"]:
                norm = normalize_skill(raw_skill)
                if norm and norm not in STOP_SKILLS:
                    canonical_casing[norm][raw_skill] += 1
                    if norm not in seen_in_doc:
                        skill_counter[norm] += 1
                        seen_in_doc.add(norm)
            html_str = item["html"]
            for sec_key, sec_name in [
                ("SUMM", "Professional summary"),
                ("EXPR", "Work experience"),
                ("EDUC", "Education"),
                ("SKLL", "Skills"),
                ("CERT", "Certifications"),
            ]:
                if f"SECTION_{sec_key}" in html_str:
                    sec_counts[sec_name] += 1

        # Top distinctive TF-IDF terms for classification & keywords
        row_vec = tfidf_matrix[idx].toarray()[0]
        top_indices = row_vec.argsort()[::-1]

        tfidf_keywords = []
        tfidf_skill_candidates = []
        cat_words = {w for w in cat.lower().split("-") if len(w) > 2}

        for fi in top_indices:
            weight = float(row_vec[fi])
            if weight <= 0:
                break
            term = str(feature_names[fi]).strip()
            norm_term = normalize_skill(term)
            if not norm_term or norm_term in STOP_SKILLS:
                continue
            if any(bad in norm_term for bad in ("company", "city", "state", "resume", "summary")):
                continue
            if len(tfidf_keywords) < 40:
                tfidf_keywords.append({"term": norm_term, "weight": round(weight, 4)})
            if (
                len(tfidf_skill_candidates) < 18
                and norm_term not in cat_words
                and len(norm_term) >= 3
                and not norm_term.isdigit()
            ):
                tfidf_skill_candidates.append(norm_term)

        # Build clean requiredSkills list combining HTML skills, concise existing skills, and TF-IDF skills
        merged_norms: list[str] = []
        seen_norms = set()

        for norm, count in skill_counter.most_common(45):
            if count < 3 and len(items) >= 20:
                continue
            if norm not in seen_norms:
                seen_norms.add(norm)
                merged_norms.append(norm)

        existing = existing_profiles.get(cat, {})
        for raw_skill in existing.get("requiredSkills", []):
            norm = normalize_skill(raw_skill)
            if not norm or norm in STOP_SKILLS or len(norm.split()) > 3:
                continue
            if norm not in seen_norms:
                seen_norms.add(norm)
                canonical_casing[norm][raw_skill] += 1
                merged_norms.append(norm)

        for norm in tfidf_skill_candidates:
            if norm not in seen_norms and len(merged_norms) < 32:
                seen_norms.add(norm)
                merged_norms.append(norm)

        display_skills = []
        seen_display = set()
        for norm in merged_norms:
            if len(display_skills) >= 28:
                break
            raw_best = (
                canonical_casing[norm].most_common(1)[0][0]
                if canonical_casing[norm]
                else norm
            )
            label = format_skill_label(raw_best)
            norm_label = normalize_skill(label)
            if not norm_label or norm_label in STOP_SKILLS:
                continue
            # avoid simple plural duplicate like database / databases
            singular = norm_label[:-1] if norm_label.endswith("s") and len(norm_label) > 4 else norm_label
            if norm_label in seen_display or singular in seen_display:
                continue
            seen_display.add(norm_label)
            seen_display.add(singular)
            display_skills.append(label)

        # Calibrated score curve (realistic 30..96 band based on skill match coverage)
        score_points = existing.get("scorePoints") or [
            {"coverage": 0.05, "score": 38, "samples": max(5, round(n * 0.25))},
            {"coverage": 0.15, "score": 56, "samples": max(5, round(n * 0.35))},
            {"coverage": 0.3, "score": 74, "samples": max(5, round(n * 0.25))},
            {"coverage": 0.5, "score": 88, "samples": max(5, round(n * 0.15))},
        ]

        samples_preview = []
        seen_ids = set()
        for item in items:
            if item["id"] and item["id"] not in seen_ids and 350 <= item["words"] <= 1100:
                seen_ids.add(item["id"])
                samples_preview.append({
                    "id": item["id"],
                    "title": item["title"],
                    "words": item["words"],
                })
                if len(samples_preview) >= 2:
                    break

        profiles[cat] = {
            "samples": n,
            "avgWords": round(sum(word_counts) / n),
            "medianWords": round(statistics.median(word_counts)),
            "p25Words": word_counts[max(0, int(n * 0.25) - 1)],
            "p75Words": word_counts[min(n - 1, int(n * 0.75))],
            "metricsRate": round(sum(1 for i in items if i["has_metrics"]) / n * 100),
            "sectionRates": {
                name: round(sec_counts[name] / n * 100)
                for name in ["Professional summary", "Work experience", "Education", "Skills", "Certifications"]
            },
            "requiredSkills": display_skills,
            "tfidfKeywords": tfidf_keywords,
            "scorePoints": score_points,
            "sampleResumes": samples_preview,
        }

    result = {
        "source": "archive (2)/Resume/Resume.csv",
        "datasetRows": total_rows,
        "categoryCount": len(categories),
        "profiles": profiles,
    }
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")

    samples_map = {}
    for cat in categories:
        chosen_ids = {s["id"] for s in profiles[cat]["sampleResumes"]}
        samples_map[cat] = [
            {
                "id": item["id"],
                "title": item["title"],
                "words": item["words"],
                "text": item["text"],
            }
            for item in rows_by_cat[cat]
            if item["id"] in chosen_ids
        ]
    samples_out = ROOT / "src" / "lib" / "dataset-samples.json"
    samples_out.write_text(json.dumps(samples_map, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(categories)} categories from {total_rows} resumes to {args.out} and samples to {samples_out}")


if __name__ == "__main__":
    main()
