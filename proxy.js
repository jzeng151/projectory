import { authHeaders, authorize } from "./lib/auth.js";

export function proxy(request) {
  const result = authorize(request.headers);
  if (result.ok) return;
  return new Response(result.message, { status: result.status, headers: authHeaders(result.status) });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
