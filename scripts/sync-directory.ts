async function main() {
  const secret = process.env.DIRECTORY_JOB_SECRET;
  const url = new URL(process.env.DIRECTORY_APP_URL ?? "");
  if (
    !secret ||
    secret.length < 32 ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  ) {
    throw new Error(
      "Set an HTTPS app origin (or HTTP loopback) and a job secret of at least 32 characters.",
    );
  }
  const response = await fetch(new URL("/api/admin/directory", url), {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(230000),
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action: "sync", allow_large_retirement: false }),
  });
  if (!response.ok)
    throw new Error(
      `Directory sync rejected (${response.status}). Review the admin interface and source; no retirement override was requested.`,
    );
  const result = await response.json();
  console.log(JSON.stringify({ synced: result.synced, counts: result.counts }));
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Sync failed");
  process.exitCode = 1;
});
