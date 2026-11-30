import { connection } from "next/server";
import { getServices } from "@/server/services";

export async function GET() {
  await connection(); // always run at request time, never prerendered at build
  try {
    await getServices().db.query("SELECT 1");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
