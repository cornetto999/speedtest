import { requireAccount, parseBody, apiError, json } from "@/lib/api-server";
import { metricsSchema } from "@/lib/validation";
import { diagnose } from "@/lib/diagnostics";
import { scoreMetrics } from "@/lib/scoring";
// Guest analysis runs locally; authenticated integrations can use this endpoint.
export async function POST(request: Request) {
  try {
    await requireAccount();
    const metrics = await parseBody(request, metricsSchema);
    return json({
      scores: scoreMetrics(metrics),
      recommendations: diagnose(metrics),
    });
  } catch (e) {
    return apiError(e);
  }
}
