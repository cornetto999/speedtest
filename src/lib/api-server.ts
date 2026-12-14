import "server-only";
import { z } from "zod";
import { getAccount } from "@/lib/supabase/server";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function requireAccount() {
  const { client, user } = await getAccount();
  if (!client)
    throw new ApiError(
      "Supabase is not configured. Follow the project setup guide to enable accounts.",
      503,
    );
  if (!user) throw new ApiError("Sign in to access private history.", 401);
  return { client, user };
}
export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ApiError("Cross-origin request rejected.", 403);
}
export async function parseBody<T>(request: Request, schema: z.ZodType<T>) {
  requireSameOrigin(request);
  const raw = await request.text();
  if (raw.length > 65000) throw new ApiError("Request is too large.", 413);
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new ApiError("Invalid JSON.", 400);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success)
    throw new ApiError(
      parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
      400,
    );
  return parsed.data;
}
export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function apiError(error: unknown) {
  if (error instanceof ApiError)
    return json({ error: error.message }, error.status);
  console.error(
    "SignalPulse API request failed",
    error instanceof Error ? error.message : "Database operation failed",
  );
  return json(
    {
      error:
        "Unable to complete the request. Verify database setup and try again.",
    },
    500,
  );
}
export function databaseError(error: { message: string; code?: string }) {
  if (error.message.includes("rate_limit"))
    throw new ApiError(
      "Please wait at least 30 seconds between saves. The daily save limit is 100 tests.",
      429,
    );
  if (error.message.includes("history_disabled"))
    throw new ApiError("History saving is disabled in Settings.", 409);
  throw new Error(error.message);
}
