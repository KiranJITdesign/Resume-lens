import { generateCoverLetterWithQwen, QWEN_MODEL } from "@/lib/qwen";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid cover letter request." }, { status: 400 });
  }

  const { resumeText, company, role, jobDescription } = (body ?? {}) as Record<string, unknown>;
  if (typeof resumeText !== "string" || !resumeText.trim()) {
    return Response.json({ error: "Upload and scan a resume first." }, { status: 400 });
  }

  try {
    const coverLetter = await generateCoverLetterWithQwen({
      resumeText: resumeText.trim(),
      company: typeof company === "string" && company.trim() ? company.trim() : "Hiring Team",
      role: typeof role === "string" && role.trim() ? role.trim() : "Target Role",
      jobDescription: typeof jobDescription === "string" ? jobDescription.trim() : undefined,
    });
    return Response.json({ coverLetter, model: QWEN_MODEL });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Qwen cover letter generation failed." },
      { status: 503 },
    );
  }
}
