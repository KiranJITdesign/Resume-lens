import { connection } from "next/server";
import { demoDashboard } from "@/lib/api";

export async function GET() {
  await connection();
  return Response.json(demoDashboard, {
    headers: { "Cache-Control": "no-store" },
  });
}
