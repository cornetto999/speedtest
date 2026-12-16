"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, RefreshCw } from "lucide-react";
import type { OutageItem, OutageReport } from "@/lib/outages";
import { api } from "@/lib/utils";

function OutageList({ items, empty }: { items: OutageItem[]; empty: string }) {
  if (!items.length) return <p>{empty}</p>;
  return (
    <ol>
      {items.map(({ name, logo, url, detail, status }) => (
        <li key={name}>
          <a href={url} target="_blank" rel="noopener noreferrer">
            <span className="outage-logo">
              <Image
                src={`/outages/${logo}`}
                width={24}
                height={24}
                alt=""
                loading="lazy"
                unoptimized={logo.endsWith(".ico")}
              />
            </span>
            <span className="outage-copy">
              <strong>
                {name} <ArrowUpRight size={12} aria-hidden="true" />
              </strong>
              <span>{detail}</span>
            </span>
            <span className="outage-status" data-status={status}>
              {status}
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function TopOutages() {
  const [report, setReport] = useState<OutageReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      try {
        const data = await api<OutageReport>("/api/outages", {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setReport(data);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void update();
    const timer = setInterval(() => {
      if (!document.hidden) void update();
    }, 300000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [attempt]);

  return (
    <section className="panel outage-panel" aria-labelledby="top-outages">
      <div className="panel-head">
        <h2 id="top-outages">
          <Activity size={17} aria-hidden="true" />
          Top outages
        </h2>
        <span>
          Last 24 hours
          {report &&
            ` · Checked ${new Date(report.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
        </span>
      </div>
      {failed ? (
        <p role="status">
          Couldn’t refresh outage reports.{" "}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            <RefreshCw size={12} /> Retry
          </button>
        </p>
      ) : (
        !report && <p role="status">Checking provider and app reports…</p>
      )}
      {report && (
        <>
          <div className="outage-columns">
            <div>
              <h3>Philippine providers</h3>
              <OutageList
                items={report.providers ?? []}
                empty={
                  report.providers === null
                    ? "Provider data unavailable."
                    : "No signals for tracked providers."
                }
              />
            </div>
            <div>
              <h3>Apps & websites · Global</h3>
              <OutageList
                items={report.apps}
                empty={
                  report.unavailableApps.length
                    ? "No incidents to display from available feeds."
                    : "No incidents reported by tracked apps."
                }
              />
              {!!report.unavailableApps.length && (
                <p>Unavailable feeds · {report.unavailableApps.join(", ")}</p>
              )}
            </div>
          </div>
          <p>
            <a
              href="https://ioda.inetintel.cc.gatech.edu/country/PH"
              target="_blank"
              rel="noopener noreferrer"
            >
              Georgia Tech IODA
            </a>{" "}
            signals can reflect partial or past disruptions. App incidents come
            from official status pages.
          </p>
        </>
      )}
    </section>
  );
}
