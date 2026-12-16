import { afterEach, expect, it, vi } from "vitest";
import { maxDuration, POST } from "@/app/api/isp-tests/route";
import { AgentError, measureServer } from "@/lib/directory/agent";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  getAccount: async () => ({ client: {}, user: { id: "test-user" } }),
}));
vi.mock("@/lib/directory/server", () => ({
  allowlisted: () => true,
  requireDirectoryDatabase: () => ({ rpc: async () => ({ error: null }) }),
  loadDirectory: async () => ({
    storage: "database",
    servers: ["Manila", "Cebu City"].map((city, i) => ({
      city,
      id: `00000000-0000-4000-8000-00000000000${i + 1}`,
      test_enabled: true,
      administrative_status: "active",
      verification_status: "verified",
      verification_expires_at: new Date(Date.now() + 3600000).toISOString(),
    })),
  }),
}));
vi.mock("@/lib/directory/agent", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/directory/agent")>()),
  agentConfigured: () => true,
  measureServer: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(measureServer).mockReset();
});

it.each([
  { elapsed: 5_000, attempts: 2, status: 502 },
  { elapsed: 120_000, attempts: 1, status: 504 },
])(
  "limits fallback attempts after $elapsed ms of the request",
  async ({ elapsed, attempts, status }) => {
    expect(maxDuration).toBe(300);
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.mocked(measureServer).mockImplementation(async () => {
      now += elapsed;
      throw new AgentError("Unavailable", "server_unavailable", "Test agent");
    });
    const response = await POST(
      new Request("https://example.test/api/isp-tests", {
        method: "POST",
        headers: { Origin: "https://example.test" },
        body: JSON.stringify({
          mode: "manual",
          server_id: "00000000-0000-4000-8000-000000000001",
          fallback: true,
        }),
      }),
    );
    expect(measureServer).toHaveBeenCalledTimes(attempts);
    expect(response.status).toBe(status);
    if (status === 504)
      expect((await response.json()).error).toContain("fallback");
  },
);
