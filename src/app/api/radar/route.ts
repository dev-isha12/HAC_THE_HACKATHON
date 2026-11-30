import { runRadar } from "@/lib/pipeline";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as unknown;
    const result = await runRadar(typeof body === "object" && body !== null ? body : {});
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown radar failure";
    return Response.json({ error: message }, { status: 500 });
  }
}
