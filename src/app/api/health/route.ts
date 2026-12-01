import { connection } from "next/server";
import { checkQwenHealth } from "@/lib/qwen";
import { datasetMetadata } from "@/lib/role-fit";

export async function GET() {
  await connection();
  const health = await checkQwenHealth();
  return Response.json(
    {
      ...health,
      datasetRows: datasetMetadata.datasetRows,
      categoryCount: datasetMetadata.categoryCount,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
