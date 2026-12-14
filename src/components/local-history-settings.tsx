"use client";
import { useState } from "react";
import { useLocalHistory } from "@/hooks/use-local-history";
import { clearLocalHistory, setLocalHistoryEnabled } from "@/lib/history/local";
import { Button } from "./ui/button";
import { Notice } from "./ui/shared";
export function LocalHistorySettings() {
  const { history, ready, error } = useLocalHistory();
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const update = (operation: () => void, success: string) => {
    setFailure("");
    try {
      operation();
      setMessage(success);
      setConfirm(false);
    } catch (e) {
      setFailure((e as Error).message);
    }
  };
  return (
    <section className="panel form-panel" style={{ marginBottom: 20 }}>
      <h2>Browser history</h2>
      <div className="form-row">
        <div>
          <h3>Save history on this device</h3>
          <p>
            Automatically save completed speed tests, stability sessions, and
            destination comparisons in this browser. No account required.
          </p>
        </div>
        <input
          type="checkbox"
          aria-label="Save history in this browser"
          disabled={!ready || Boolean(error)}
          checked={history.enabled}
          onChange={(e) =>
            update(
              () => setLocalHistoryEnabled(e.target.checked),
              e.target.checked
                ? "Browser history saving enabled."
                : "Future tests will not be saved locally. Existing history is kept.",
            )
          }
        />
      </div>
      <p className="consent-detail">
        Keeps your latest 500 speed tests, 50 stability sessions, and 100
        destination comparisons. These records are available to anyone using
        this browser profile. They stay on this browser and site address, and
        clearing site data removes them. Signed-in cloud saving is controlled
        separately.
      </p>
      <p className="text-muted" style={{ fontSize: 13, margin: "18px 0" }}>
        {history.results.length} speed tests · {history.stability.length}{" "}
        stability sessions · {history.comparisons.length} destination
        comparisons
      </p>
      {confirm ? (
        <div className="stack">
          <p>
            Delete all history saved in this browser? Cloud history will remain.
            This cannot be undone.
          </p>
          <div className="table-action">
            <Button
              variant="destructive"
              onClick={() =>
                update(
                  () => clearLocalHistory(),
                  "All browser history cleared.",
                )
              }
            >
              Delete browser history
            </Button>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Keep history
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="outline"
          disabled={
            !ready ||
            (!error &&
              !history.results.length &&
              !history.stability.length &&
              !history.comparisons.length)
          }
          onClick={() => setConfirm(true)}
        >
          Clear browser history
        </Button>
      )}
      {(failure || error) && <Notice error>{failure || error}</Notice>}
      {message && <Notice>{message}</Notice>}
    </section>
  );
}
