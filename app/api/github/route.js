import { fetchProject } from "../../../lib/github.js";
import { authHeaders, authorize } from "../../../lib/auth.js";

export const runtime = "nodejs";

export async function POST(request) {
  try {
    const authorization = authorize(request.headers);
    if (!authorization.ok) {
      return Response.json(
        { error: authorization.message },
        { status: authorization.status, headers: authHeaders(authorization.status) },
      );
    }
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 20_000) return Response.json({ error: "Request is too large." }, { status: 413 });
    const project = await fetchProject(await request.json());
    return Response.json(project, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json(
      { error: error.message || "GitHub could not be reached." },
      { status: error.status || 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
