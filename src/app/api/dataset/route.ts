import { connection } from "next/server";
import datasetSamples from "@/lib/dataset-samples.json";
import {
  datasetRoleCategories,
  formatRoleCategory,
  getRoleProfile,
} from "@/lib/role-fit";

type SampleEntry = {
  id: string;
  title: string;
  words: number;
  text: string;
};

const sampleStore = datasetSamples as Record<string, SampleEntry[]>;

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const category = url.searchParams.get("category")?.toUpperCase();
  const sampleId = url.searchParams.get("sampleId")?.trim();

  if (sampleId && category) {
    if (!datasetRoleCategories.includes(category) || !/^\d+$/.test(sampleId)) {
      return Response.json({ error: "Invalid dataset sample request." }, { status: 400 });
    }
    const found = (sampleStore[category] ?? []).find((item) => item.id === sampleId);
    if (!found) {
      return Response.json({ error: "Sample resume not found." }, { status: 404 });
    }
    return Response.json(
      {
        id: found.id,
        category,
        fileName: `${category}_${found.id}.pdf`,
        resumeText: found.text,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const categories = datasetRoleCategories.map((key) => {
    const profile = getRoleProfile(key);
    return {
      key,
      label: formatRoleCategory(key),
      samples: profile?.samples ?? 0,
      avgWords: profile?.avgWords ?? 750,
    };
  });

  const targetCategories =
    category && datasetRoleCategories.includes(category) ? [category] : datasetRoleCategories;

  const samples = targetCategories.flatMap((cat) =>
    (sampleStore[cat] ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      words: item.words,
      category: cat,
      categoryLabel: formatRoleCategory(cat),
    })),
  );

  return Response.json(
    { categories, samples },
    { headers: { "Cache-Control": "no-store" } },
  );
}
