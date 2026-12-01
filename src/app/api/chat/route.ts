import { chatWithQwen, QWEN_MODEL } from "@/lib/qwen";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid chat payload." }, { status: 400 });
  }

  const { question, resumeText, contextSummary } = (body ?? {}) as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim()) {
    return Response.json({ error: "Question is required." }, { status: 400 });
  }

  try {
    const reply = await chatWithQwen({
      question: question.trim().slice(0, 800),
      resumeText: typeof resumeText === "string" ? resumeText : undefined,
      contextSummary: typeof contextSummary === "string" ? contextSummary : undefined,
    });
    return Response.json({ reply, model: QWEN_MODEL });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Qwen chat failed." },
      { status: 503 },
    );
  }
}
